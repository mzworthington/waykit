import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const GRAFANA_COLLECTOR_LAUNCHD_LABEL = 'uk.co.mzworthington.waykit.otelcol';

const plistTemplatePath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'grafana-otelcol.plist'
);

export interface GrafanaLaunchAgentFiles {
  plistPath: string;
  logPath: string;
}

export interface LaunchctlResult {
  status: number | null;
}

export function installGrafanaLaunchAgent(input: {
  homeDir: string;
  uid: number;
  plistPath: string;
  runLaunchctl: (args: string[]) => LaunchctlResult;
}): { ok: true } | { ok: false; reason: string } {
  const domain = `gui/${input.uid}`;
  const service = `${domain}/${GRAFANA_COLLECTOR_LAUNCHD_LABEL}`;
  input.runLaunchctl(['bootout', service]);
  const loaded = bootstrapLaunchAgent(input.runLaunchctl, domain, input.plistPath);
  if (loaded.status !== 0) {
    return { ok: false, reason: 'launchctl bootstrap failed for the Grafana collector.' };
  }
  const enabled = input.runLaunchctl(['enable', service]);
  if (enabled.status !== 0) {
    return { ok: false, reason: 'launchctl enable failed for the Grafana collector.' };
  }
  const started = input.runLaunchctl(['kickstart', '-k', service]);
  if (started.status !== 0) {
    return { ok: false, reason: 'launchctl kickstart failed for the Grafana collector.' };
  }
  return { ok: true };
}

export function enableGrafanaCollectorAtLogin(input: {
  homeDir: string;
  uid: number;
  collectScript: string;
  pathEnv: string;
  platform: NodeJS.Platform;
  runLaunchctl: (args: string[]) => LaunchctlResult;
}): { ok: true; plistPath: string } | { ok: false; reason: string } {
  if (input.platform !== 'darwin') {
    return { ok: false, reason: 'Login collector install currently supports macOS LaunchAgents.' };
  }
  const written = writeGrafanaLaunchAgent({
    homeDir: input.homeDir,
    collectScript: input.collectScript,
    pathEnv: input.pathEnv
  });
  const installed = installGrafanaLaunchAgent({
    homeDir: input.homeDir,
    uid: input.uid,
    plistPath: written.plistPath,
    runLaunchctl: input.runLaunchctl
  });
  if (!installed.ok) return installed;
  return { ok: true, plistPath: written.plistPath };
}

export function writeGrafanaLaunchAgent(input: {
  homeDir: string;
  collectScript: string;
  pathEnv: string;
}): GrafanaLaunchAgentFiles {
  const agentsDir = path.join(input.homeDir, 'Library', 'LaunchAgents');
  const grafanaDir = path.join(input.homeDir, '.config', 'waykit', 'grafana');
  fs.mkdirSync(agentsDir, { recursive: true });
  fs.mkdirSync(grafanaDir, { recursive: true, mode: 0o700 });

  const plistPath = path.join(agentsDir, `${GRAFANA_COLLECTOR_LAUNCHD_LABEL}.plist`);
  const logPath = path.join(grafanaDir, 'collector.log');
  const template = fs.readFileSync(plistTemplatePath, 'utf8');
  const body = template
    .replaceAll('{{COLLECT_SCRIPT}}', escapeXml(input.collectScript))
    .replaceAll('{{HOME}}', escapeXml(input.homeDir))
    .replaceAll('{{LOG_PATH}}', escapeXml(logPath))
    .replaceAll('{{PATH}}', escapeXml(input.pathEnv));
  fs.writeFileSync(plistPath, body, { encoding: 'utf8', mode: 0o644 });
  return { plistPath, logPath };
}

function bootstrapLaunchAgent(
  runLaunchctl: (args: string[]) => LaunchctlResult,
  domain: string,
  plistPath: string
): LaunchctlResult {
  let loaded = runLaunchctl(['bootstrap', domain, plistPath]);
  for (let attempt = 0; loaded.status !== 0 && attempt < 4; attempt += 1) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);
    loaded = runLaunchctl(['bootstrap', domain, plistPath]);
  }
  return loaded;
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

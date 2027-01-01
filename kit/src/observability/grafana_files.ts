import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const cloudEnvTemplatePath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'grafana-cloud.env'
);
const collectScriptTemplatePath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'grafana-collect.sh'
);

export interface GrafanaApplyFiles {
  collectorPath: string;
  hostEnvPath: string;
  ingestEnvPath: string;
  cloudEnvPath: string;
  collectScriptPath: string;
}

export function writeGrafanaApplyFiles(input: {
  dir: string;
  collectorYaml: string;
  hostEnv: string;
  ingestEnv: {
    GRAFANA_URL: string;
    GRAFANA_CLOUD_OTLP_ENDPOINT: string;
    GRAFANA_CLOUD_INSTANCE_ID: string;
    GRAFANA_CLOUD_API_TOKEN: string;
  };
}): GrafanaApplyFiles {
  fs.mkdirSync(input.dir, { recursive: true, mode: 0o700 });
  const collectorPath = path.join(input.dir, 'collector.yaml');
  const hostEnvPath = path.join(input.dir, 'host.env');
  const ingestEnvPath = path.join(input.dir, 'ingest.env');
  const cloudEnvPath = path.join(input.dir, 'cloud.env');
  const collectScriptPath = path.join(input.dir, 'collect.sh');

  fs.writeFileSync(collectorPath, input.collectorYaml, { encoding: 'utf8', mode: 0o644 });
  fs.writeFileSync(hostEnvPath, input.hostEnv, { encoding: 'utf8', mode: 0o644 });
  const ingestBody = Object.entries(input.ingestEnv)
    .map(([key, value]) => `${key}=${value}`)
    .join('\n')
    .concat('\n');
  fs.writeFileSync(ingestEnvPath, ingestBody, { encoding: 'utf8', mode: 0o600 });
  fs.chmodSync(ingestEnvPath, 0o600);

  const basic = Buffer.from(
    `${input.ingestEnv.GRAFANA_CLOUD_INSTANCE_ID}:${input.ingestEnv.GRAFANA_CLOUD_API_TOKEN}`,
    'utf8'
  ).toString('base64');
  const cloudBody = fs
    .readFileSync(cloudEnvTemplatePath, 'utf8')
    .replaceAll('{{OTEL_EXPORTER_OTLP_ENDPOINT}}', input.ingestEnv.GRAFANA_CLOUD_OTLP_ENDPOINT)
    .replaceAll('{{OTEL_BASIC_AUTH}}', basic);
  fs.writeFileSync(cloudEnvPath, cloudBody, { encoding: 'utf8', mode: 0o600 });
  fs.chmodSync(cloudEnvPath, 0o600);

  fs.copyFileSync(collectScriptTemplatePath, collectScriptPath);
  fs.chmodSync(collectScriptPath, 0o700);

  return { collectorPath, hostEnvPath, ingestEnvPath, cloudEnvPath, collectScriptPath };
}

export function mergeGrafanaApplyEnv(
  env: NodeJS.ProcessEnv,
  stored: Record<string, string>
): NodeJS.ProcessEnv {
  const merged: NodeJS.ProcessEnv = { ...stored };
  for (const [key, value] of Object.entries(env)) {
    if (value !== undefined && value.trim() !== '') {
      merged[key] = value;
    }
  }
  return merged;
}

export function loadGrafanaIngestEnv(dir: string): Record<string, string> {
  const ingestEnvPath = path.join(dir, 'ingest.env');
  if (!fs.existsSync(ingestEnvPath)) return {};
  const loaded: Record<string, string> = {};
  for (const line of fs.readFileSync(ingestEnvPath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    loaded[trimmed.slice(0, eq)] = trimmed.slice(eq + 1);
  }
  return loaded;
}

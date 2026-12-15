import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { composeMCP, restoreProjectMcp } from './compose_mcp.js';

const kitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const KIT_TSX_LOADER = '${userHome}/.agents/node_modules/tsx/dist/esm/index.mjs';

function assertStdioUsesKitTsx(server: unknown): void {
  const cfg = server as { command?: string; args?: string[] };
  assert.equal(cfg.command, 'node');
  assert.equal(cfg.args?.[0], '--import');
  assert.equal(cfg.args?.[1], KIT_TSX_LOADER);
  assert.ok(!cfg.args?.includes('tsx/esm'), 'bare tsx/esm resolves from Cursor cwd, not the kit');
}

function writeServer(
  root: string,
  id: string,
  mcp: Record<string, unknown>,
  requiredEnv: string[] = []
): void {
  const dir = path.join(root, 'mcps', 'servers', id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'server.json'), JSON.stringify({ mcp, requiredEnv }), 'utf8');
}

function writeProfile(root: string, name: string, servers: string[]): string {
  const dir = path.join(root, 'mcps', 'profiles');
  fs.mkdirSync(dir, { recursive: true });
  const profilePath = path.join(dir, `${name}.json`);
  fs.writeFileSync(profilePath, JSON.stringify({ name, servers }), 'utf8');
  return profilePath;
}

describe('composeMCP', () => {
  it('writes merged mcpServers to an output file', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-'));
    writeProfile(root, 'demo', ['alpha', 'beta']);
    writeServer(root, 'alpha', { alpha: { command: 'npx', args: ['alpha'] } });
    writeServer(root, 'beta', { beta: { command: 'node', args: ['beta.js'] } });
    const out = path.join(root, 'out', 'mcp.json');
    composeMCP('demo', out, false, { repoDir: root, env: {} });
    const body = JSON.parse(fs.readFileSync(out, 'utf8')) as { mcpServers: Record<string, unknown> };
    assert.deepEqual(Object.keys(body.mcpServers), ['alpha', 'beta']);
  });

  it('backs up an existing output file', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-'));
    writeProfile(root, 'demo', ['alpha']);
    writeServer(root, 'alpha', { alpha: { command: 'npx' } });
    const out = path.join(root, 'mcp.json');
    fs.writeFileSync(out, '{"old":true}\n', 'utf8');
    composeMCP('demo', out, false, { repoDir: root, env: {} });
    const backups = fs.readdirSync(root).filter((f) => f.startsWith('mcp.json.bak.'));
    assert.equal(backups.length, 1);
    assert.equal(fs.readFileSync(path.join(root, backups[0]!), 'utf8'), '{"old":true}\n');
  });

  it('replaces the host server list when reset is set', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-'));
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-home-'));
    writeProfile(root, 'demo', ['alpha']);
    writeServer(root, 'alpha', { alpha: { command: 'npx' } });
    const cursor = path.join(home, '.cursor', 'mcp.json');
    fs.mkdirSync(path.dirname(cursor), { recursive: true });
    fs.writeFileSync(
      cursor,
      JSON.stringify({
        theme: 'dark',
        waykitServers: ['old'],
        mcpServers: { old: { command: 'x' }, mine: { command: 'mine' } }
      }),
      'utf8'
    );
    composeMCP('demo', undefined, true, {
      repoDir: root,
      homedir: home,
      hosts: ['cursor'],
      env: {},
      reset: true
    });
    const body = JSON.parse(fs.readFileSync(cursor, 'utf8')) as {
      theme: string;
      mcpServers: Record<string, unknown>;
    };
    assert.equal(body.theme, 'dark');
    assert.deepEqual(Object.keys(body.mcpServers), ['alpha']);
  });

  it('installs into the Cursor config dir under homedir', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-'));
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-home-'));
    const cursorDir = path.join(home, 'cursor-config');
    writeProfile(root, 'demo', ['alpha']);
    writeServer(root, 'alpha', { alpha: { command: 'npx' } });
    composeMCP('demo', undefined, true, { repoDir: root, homedir: home, cursorDir, env: {} });
    const installed = path.join(cursorDir, 'mcp.json');
    assert.equal(fs.existsSync(installed), true);
    const body = JSON.parse(fs.readFileSync(installed, 'utf8')) as { mcpServers: { alpha: unknown } };
    assert.ok(body.mcpServers.alpha);
    assert.equal(fs.existsSync(path.join(home, '.claude.json')), true);
  });

  it('accepts a profile path and warns on missing required env', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-'));
    writeServer(root, 'alpha', { alpha: { command: 'npx' } }, ['NEED_ME']);
    const profilePath = path.join(root, 'custom.json');
    fs.writeFileSync(profilePath, JSON.stringify({ servers: ['alpha'] }), 'utf8');
    const out = path.join(root, 'mcp.json');
    const warnings: string[] = [];
    const orig = console.warn;
    console.warn = (msg?: unknown) => {
      warnings.push(String(msg));
    };
    try {
      composeMCP(profilePath, out, false, { repoDir: root, env: {} });
    } finally {
      console.warn = orig;
    }
    assert.match(warnings.join('\n'), /alpha:NEED_ME/);
  });

  it('rejects a missing profile', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-'));
    fs.mkdirSync(path.join(root, 'mcps', 'profiles'), { recursive: true });
    assert.throws(() => composeMCP('nope', undefined, false, { repoDir: root }), /Profile JSON not found/);
  });

  it('rejects duplicate mcpServers keys', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-'));
    writeProfile(root, 'demo', ['a', 'b']);
    writeServer(root, 'a', { shared: { command: 'npx' } });
    writeServer(root, 'b', { shared: { command: 'node' } });
    assert.throws(
      () => composeMCP('demo', path.join(root, 'out.json'), false, { repoDir: root, env: {} }),
      /Duplicate mcpServers key 'shared'/
    );
  });

  it('rejects an empty mcp object', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-'));
    writeProfile(root, 'demo', ['alpha']);
    writeServer(root, 'alpha', {});
    assert.throws(
      () => composeMCP('demo', path.join(root, 'out.json'), false, { repoDir: root, env: {} }),
      /must contain a non-empty mcp object/
    );
  });

  it('keeps Linear and GitHub off the default profile and on trackers', () => {
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-default-')), 'mcp.json');
    composeMCP('default', out, false, { repoDir: kitRoot, env: {} });
    const body = JSON.parse(fs.readFileSync(out, 'utf8')) as {
      mcpServers: Record<string, { url?: string }>;
    };
    assert.equal(body.mcpServers.linear, undefined);
    assert.equal(body.mcpServers.github, undefined);
    assert.ok(body.mcpServers['kit-knowledge']);
    assert.ok(body.mcpServers.memory);
    assert.ok(body.mcpServers.context7);
    assert.equal(
      body.mcpServers['build-monitor']?.url,
      'https://monitor.mzworthington.co.uk/mcp'
    );
    assert.equal(body.mcpServers.notion, undefined);
    assert.equal(body.mcpServers.slack, undefined);
    assertStdioUsesKitTsx(body.mcpServers['kit-knowledge']);
    assertStdioUsesKitTsx(body.mcpServers.memory);

    const trackersOut = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-trackers-')), 'mcp.json');
    composeMCP('trackers', trackersOut, false, { repoDir: kitRoot, env: {} });
    const trackers = JSON.parse(fs.readFileSync(trackersOut, 'utf8')) as {
      mcpServers: Record<string, { url?: string }>;
    };
    assert.equal(trackers.mcpServers.linear?.url, 'https://mcp.linear.app/mcp');
    assert.ok(trackers.mcpServers.github);
  });

  it('composes the cloudflare-ops profile from the kit catalog', () => {
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-cf-')), 'mcp.json');
    composeMCP('cloudflare-ops', out, false, { repoDir: kitRoot, env: {} });
    const body = JSON.parse(fs.readFileSync(out, 'utf8')) as {
      mcpServers: Record<string, { url?: string }>;
    };
    assert.equal(body.mcpServers.cloudflare?.url, 'https://mcp.cloudflare.com/mcp');
    assert.equal(
      body.mcpServers['cloudflare-observability']?.url,
      'https://observability.mcp.cloudflare.com/mcp'
    );
    assert.ok(body.mcpServers['kit-knowledge']);
    assert.equal(body.mcpServers.vercel, undefined);
  });

  it('composes the warp profile from the kit catalog', () => {
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-warp-')), 'mcp.json');
    composeMCP('warp', out, false, { repoDir: kitRoot, env: {} });
    const body = JSON.parse(fs.readFileSync(out, 'utf8')) as {
      mcpServers: Record<string, { url?: string }>;
    };
    assert.equal(body.mcpServers['warp-factory']?.url, 'https://app.warp.dev/api/v1/mcp/factory');
    assert.ok(body.mcpServers['kit-knowledge']);
    assert.ok(body.mcpServers.github);
    assert.ok(body.mcpServers.memory);
    assert.equal(body.mcpServers.linear, undefined);
    assert.equal(body.mcpServers.context7, undefined);
  });

  it('composes the sonar profile from the kit catalog', () => {
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-sonar-')), 'mcp.json');
    composeMCP('sonar', out, false, { repoDir: kitRoot, env: {} });
    const body = JSON.parse(fs.readFileSync(out, 'utf8')) as {
      mcpServers: Record<string, { url?: string; headers?: Record<string, string> }>;
    };
    assert.equal(body.mcpServers.sonarqube?.url, 'https://api.sonarcloud.io/mcp');
    assert.equal(body.mcpServers.sonarqube?.headers?.Authorization, 'Bearer ${env:SONARQUBE_TOKEN}');
    assert.equal(body.mcpServers.sonarqube?.headers?.SONARQUBE_ORG, '${env:SONARQUBE_ORG}');
    assert.ok(body.mcpServers['kit-knowledge']);
    assert.ok(body.mcpServers.github);
    assert.ok(body.mcpServers.memory);
    assert.equal(body.mcpServers.linear, undefined);
    assert.equal(body.mcpServers.context7, undefined);
    assert.equal(body.mcpServers['build-monitor'], undefined);
  });

  it('keeps the public build monitor on collab because collab is default plus chat', () => {
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-collab-')), 'mcp.json');
    composeMCP('collab', out, false, { repoDir: kitRoot, env: {} });
    const body = JSON.parse(fs.readFileSync(out, 'utf8')) as {
      mcpServers: Record<string, { url?: string }>;
    };
    assert.equal(
      body.mcpServers['build-monitor']?.url,
      'https://monitor.mzworthington.co.uk/mcp'
    );
    assert.ok(body.mcpServers.notion);
    assert.ok(body.mcpServers.slack);
  });

  it('composes the posthog profile from the kit catalog', () => {
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-ph-')), 'mcp.json');
    composeMCP('posthog', out, false, { repoDir: kitRoot, env: {} });
    const body = JSON.parse(fs.readFileSync(out, 'utf8')) as {
      mcpServers: Record<string, { url?: string }>;
    };
    assert.equal(body.mcpServers.posthog?.url, 'https://mcp.posthog.com/mcp');
    assert.ok(body.mcpServers['kit-knowledge']);
    assert.ok(body.mcpServers.github);
    assert.ok(body.mcpServers.memory);
    assert.equal(body.mcpServers.linear, undefined);
    assert.equal(body.mcpServers.context7, undefined);
  });

  it('composes the signoz profile from the kit catalog', () => {
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-signoz-')), 'mcp.json');
    composeMCP('signoz', out, false, { repoDir: kitRoot, env: {} });
    const body = JSON.parse(fs.readFileSync(out, 'utf8')) as {
      mcpServers: Record<
        string,
        { command?: string; args?: string[]; env?: Record<string, string>; url?: string }
      >;
    };
    assert.equal(body.mcpServers.signoz?.command, 'mise');
    assert.deepEqual(body.mcpServers.signoz?.args, [
      'exec',
      '--cd',
      '${userHome}/.agents',
      '--',
      'signoz-mcp-server'
    ]);
    assert.equal(body.mcpServers.signoz?.env?.SIGNOZ_URL, '${env:SIGNOZ_URL}');
    assert.equal(body.mcpServers.signoz?.env?.SIGNOZ_API_KEY, '${env:SIGNOZ_API_KEY}');
    assert.ok(body.mcpServers['kit-knowledge']);
    assert.ok(body.mcpServers.github);
    assert.ok(body.mcpServers.memory);
    assert.equal(body.mcpServers.linear, undefined);
    assert.equal(body.mcpServers.context7, undefined);
    assert.equal(body.mcpServers.posthog, undefined);
  });

  it('pins signoz-mcp-server in kit mise.toml and does not pin otelop', () => {
    const body = fs.readFileSync(path.join(kitRoot, 'mise.toml'), 'utf8');
    assert.match(body, /github:SigNoz\/signoz-mcp-server/);
    assert.match(body, /0\.14\.0/);
    assert.doesNotMatch(body, /otelop/);
    assert.match(body, /mise install/);
  });

  it('documents the operator SigNoz Cloud instance without committing keys', () => {
    const body = fs.readFileSync(path.join(kitRoot, 'mcps/servers/signoz/README.md'), 'utf8');
    assert.match(body, /https:\/\/awake-redfish\.us2\.signoz\.cloud/);
    assert.match(body, /https:\/\/ingest\.us2\.signoz\.cloud:443/);
    assert.match(body, /https:\/\/mcp\.us2\.signoz\.cloud\/mcp/);
    assert.match(body, /signoz-ingestion-key/);
    assert.doesNotMatch(body, /signoz-ingestion-key=[A-Za-z0-9_-]{8,}/);
    assert.doesNotMatch(body, /SIGNOZ_API_KEY=[A-Za-z0-9_-]{8,}/);
  });

  it('keeps signoz off the default profile', () => {
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-default-signoz-')), 'mcp.json');
    composeMCP('default', out, false, { repoDir: kitRoot, env: {} });
    const body = JSON.parse(fs.readFileSync(out, 'utf8')) as {
      mcpServers: Record<string, unknown>;
    };
    assert.equal(body.mcpServers.signoz, undefined);
  });

  it('composes the astro profile from the kit catalog', () => {
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-astro-')), 'mcp.json');
    composeMCP('astro', out, false, { repoDir: kitRoot, env: {} });
    const body = JSON.parse(fs.readFileSync(out, 'utf8')) as {
      mcpServers: Record<string, { url?: string }>;
    };
    assert.equal(body.mcpServers['astro-docs']?.url, 'https://mcp.docs.astro.build/mcp');
    assert.ok(body.mcpServers['kit-knowledge']);
    assert.equal(body.mcpServers.context7, undefined);
  });

  it('records installed server keys on the project profile stamp', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-stamp-'));
    const project = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-project-'));
    writeProfile(root, 'demo', ['alpha']);
    writeServer(root, 'alpha', { alpha: { command: 'npx' } });
    composeMCP('demo', undefined, false, {
      repoDir: root,
      installProject: true,
      projectDir: project,
      hosts: ['claude'],
      env: {}
    });
    const stamp = JSON.parse(fs.readFileSync(path.join(project, '.wk-mcp-profile.stamp'), 'utf8')) as {
      current: string;
      servers?: string[];
    };
    assert.equal(stamp.current, 'demo');
    assert.deepEqual(stamp.servers, ['alpha']);
  });

  it('restores the previous project profile after cloudflare-ops', () => {
    const project = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-restore-'));
    const cursorDir = path.join(project, 'cursor-config');
    composeMCP('default', undefined, false, {
      repoDir: kitRoot,
      installProject: true,
      projectDir: project,
      cursorDir,
      hosts: ['cursor'],
      env: {}
    });
    composeMCP('cloudflare-ops', undefined, false, {
      repoDir: kitRoot,
      installProject: true,
      projectDir: project,
      cursorDir,
      hosts: ['cursor'],
      env: {}
    });
    const ops = JSON.parse(fs.readFileSync(path.join(cursorDir, 'mcp.json'), 'utf8')) as {
      mcpServers: Record<string, { url?: string }>;
    };
    assert.ok(ops.mcpServers.cloudflare);
    restoreProjectMcp({
      repoDir: kitRoot,
      projectDir: project,
      cursorDir,
      hosts: ['cursor'],
      env: {}
    });
    const restored = JSON.parse(fs.readFileSync(path.join(cursorDir, 'mcp.json'), 'utf8')) as {
      mcpServers: Record<string, { url?: string }>;
    };
    assert.ok(restored.mcpServers['kit-knowledge']);
    assert.equal(restored.mcpServers.linear, undefined);
    assert.equal(restored.mcpServers.cloudflare, undefined);
    assert.ok(Object.keys(restored.mcpServers).length > 0);
  });

  it('restores kit default into a non-empty project file when nothing was composed', () => {
    const project = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-mcp-restore-empty-'));
    const cursorDir = path.join(project, 'cursor-config');
    restoreProjectMcp({
      repoDir: kitRoot,
      projectDir: project,
      cursorDir,
      hosts: ['cursor'],
      env: {}
    });
    const body = JSON.parse(fs.readFileSync(path.join(cursorDir, 'mcp.json'), 'utf8')) as {
      mcpServers: Record<string, unknown>;
    };
    assert.ok(body.mcpServers['kit-knowledge']);
    assert.notEqual(JSON.stringify(body.mcpServers), '{}');
  });
});

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { parseKitArgv } from '../cli/parse.js';
import { runKitCommand } from '../cli/run.js';
import { writeGrafanaApplyFiles } from './grafana_files.js';

describe('wk otel apply', () => {
  it('fails closed when the Grafana service token is missing and never prints a secret', async () => {
    const chunks: string[] = [];
    const originalError = console.error;
    console.error = ((...args: unknown[]) => {
      chunks.push(args.map(String).join(' '));
    }) as typeof console.error;

    try {
      const command = parseKitArgv(['otel', 'apply'], {
        cwd: '/work',
        repoDir: '/work'
      });
      const code = await runKitCommand(command, {
        repoDir: '/work',
        env: { GRAFANA_URL: 'https://example.grafana.net' }
      });
      const output = chunks.join('');
      assert.equal(code, 1);
      assert.match(output, /GRAFANA_SERVICE_TOKEN/);
      assert.doesNotMatch(output, /glsa_|glc_/);
    } finally {
      console.error = originalError;
    }
  });
});

describe('wk otel probe', () => {
  it('reads Grafana Cloud ingest settings from the stored ingest file when the shell has no GRAFANA_CLOUD vars', async () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-otel-probe-'));
    const grafanaDir = path.join(home, '.config', 'waykit', 'grafana');
    const seen: { auth?: string } = {};
    const server = http.createServer((req, res) => {
      seen.auth = req.headers.authorization;
      req.resume();
      req.on('end', () => {
        res.statusCode = 200;
        res.end();
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    assert.ok(address && typeof address === 'object');

    writeGrafanaApplyFiles({
      dir: grafanaDir,
      collectorYaml: 'receivers:\n  otlp: {}\n',
      hostEnv: 'OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318\n',
      ingestEnv: {
        GRAFANA_URL: 'https://example.grafana.net',
        GRAFANA_CLOUD_OTLP_ENDPOINT: `http://127.0.0.1:${address.port}/otlp`,
        GRAFANA_CLOUD_INSTANCE_ID: '1986675',
        GRAFANA_CLOUD_API_TOKEN: 'glc_stored_probe_secret'
      }
    });

    const chunks: string[] = [];
    const originalLog = console.log;
    const originalError = console.error;
    console.log = ((...args: unknown[]) => {
      chunks.push(args.map(String).join(' '));
    }) as typeof console.log;
    console.error = ((...args: unknown[]) => {
      chunks.push(args.map(String).join(' '));
    }) as typeof console.error;

    try {
      const command = parseKitArgv(['otel', 'probe'], {
        cwd: '/work',
        repoDir: '/work'
      });
      const code = await runKitCommand(command, {
        repoDir: '/work',
        homedir: home,
        env: {}
      });
      const output = chunks.join('');
      assert.equal(code, 0);
      assert.match(output, /OTLP probe accepted/);
      assert.equal(
        seen.auth,
        `Basic ${Buffer.from('1986675:glc_stored_probe_secret', 'utf8').toString('base64')}`
      );
      assert.doesNotMatch(output, /glc_stored_probe_secret/);
    } finally {
      console.log = originalLog;
      console.error = originalError;
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });
});

describe('wk otel sync', () => {
  it('fails closed when the Cursor API key is missing and never prints a secret', async () => {
    const chunks: string[] = [];
    const originalError = console.error;
    console.error = ((...args: unknown[]) => {
      chunks.push(args.map(String).join(' '));
    }) as typeof console.error;

    try {
      const command = parseKitArgv(['otel', 'sync'], {
        cwd: '/work',
        repoDir: '/work'
      });
      const code = await runKitCommand(command, {
        repoDir: '/work',
        env: {}
      });
      const output = chunks.join('');
      assert.equal(code, 1);
      assert.match(output, /CURSOR_OTEL_API_TOKEN|CURSOR_API_KEY|CURSOR_TOKEN/);
      assert.doesNotMatch(output, /key_|glsa_|glc_/);
    } finally {
      console.error = originalError;
    }
  });

  it('fails closed when Grafana ingest settings are missing and never prints a secret', async () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-otel-sync-ingest-'));
    const chunks: string[] = [];
    const originalError = console.error;
    console.error = ((...args: unknown[]) => {
      chunks.push(args.map(String).join(' '));
    }) as typeof console.error;

    try {
      const command = parseKitArgv(['otel', 'sync'], {
        cwd: '/work',
        repoDir: '/work'
      });
      const code = await runKitCommand(command, {
        repoDir: '/work',
        homedir: home,
        env: { CURSOR_API_KEY: 'key_sync_secret_should_not_print' }
      });
      const output = chunks.join('');
      assert.equal(code, 1);
      assert.match(output, /GRAFANA_CLOUD_OTLP_ENDPOINT|ingest\.env|Grafana ingest/);
      assert.doesNotMatch(output, /key_sync_secret_should_not_print|glsa_|glc_/);
    } finally {
      console.error = originalError;
    }
  });

  it('accepts CURSOR_OTEL_API_TOKEN when the other Cursor key names are unset', async () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-otel-sync-otel-token-'));
    const chunks: string[] = [];
    const originalError = console.error;
    console.error = ((...args: unknown[]) => {
      chunks.push(args.map(String).join(' '));
    }) as typeof console.error;

    try {
      const command = parseKitArgv(['otel', 'sync'], {
        cwd: '/work',
        repoDir: '/work'
      });
      const code = await runKitCommand(command, {
        repoDir: '/work',
        homedir: home,
        env: { CURSOR_OTEL_API_TOKEN: 'key_otel_token_should_not_print' }
      });
      const output = chunks.join('');
      assert.equal(code, 1);
      assert.match(output, /GRAFANA_CLOUD_OTLP_ENDPOINT|ingest\.env|Grafana ingest/);
      assert.doesNotMatch(output, /Missing CURSOR_/);
      assert.doesNotMatch(output, /key_otel_token_should_not_print|glsa_|glc_/);
    } finally {
      console.error = originalError;
    }
  });

  it('exports a finished run with recorded usage once and omits conversation text', async () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-otel-sync-export-'));
    const grafanaDir = path.join(home, '.config', 'waykit', 'grafana');
    const agentId = 'bc-00000000-0000-0000-0000-000000000001';
    const runId = 'run-00000000-0000-0000-0000-000000000001';
    const conversation = 'Added README.md with installation instructions.';
    const seenLogs: string[] = [];
    const server = http.createServer((req, res) => {
      const url = req.url ?? '';
      if (req.method === 'GET' && url.startsWith('/v1/agents?')) {
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ items: [{ id: agentId, name: 'Add README', status: 'IDLE' }] }));
        return;
      }
      if (req.method === 'GET' && url === `/v1/agents/${agentId}/runs?limit=100`) {
        res.setHeader('content-type', 'application/json');
        res.end(
          JSON.stringify({
            items: [
              {
                id: runId,
                agentId,
                status: 'FINISHED',
                createdAt: '2026-04-13T18:30:00.000Z',
                updatedAt: '2026-04-13T18:45:00.000Z'
              }
            ]
          })
        );
        return;
      }
      if (req.method === 'GET' && url === `/v1/agents/${agentId}/runs/${runId}`) {
        res.setHeader('content-type', 'application/json');
        res.end(
          JSON.stringify({
            id: runId,
            agentId,
            status: 'FINISHED',
            createdAt: '2026-04-13T18:30:00.000Z',
            updatedAt: '2026-04-13T18:45:00.000Z',
            durationMs: 12357,
            result: conversation
          })
        );
        return;
      }
      if (req.method === 'GET' && url.startsWith(`/v1/agents/${agentId}/usage`)) {
        res.setHeader('content-type', 'application/json');
        res.end(
          JSON.stringify({
            runs: [
              {
                id: runId,
                usageUuid: '00000000-0000-0000-0000-000000000001',
                usage: {
                  inputTokens: 6160,
                  outputTokens: 1660,
                  cacheWriteTokens: 11100,
                  cacheReadTokens: 21300,
                  totalTokens: 40220
                }
              }
            ]
          })
        );
        return;
      }
      if (req.method === 'POST' && url.endsWith('/v1/logs')) {
        const chunks: Buffer[] = [];
        req.on('data', (chunk: Buffer) => chunks.push(chunk));
        req.on('end', () => {
          seenLogs.push(Buffer.concat(chunks).toString('utf8'));
          res.statusCode = 200;
          res.end();
        });
        return;
      }
      res.statusCode = 404;
      res.end();
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const origin = `http://127.0.0.1:${address.port}`;

    writeGrafanaApplyFiles({
      dir: grafanaDir,
      collectorYaml: 'receivers:\n  otlp: {}\n',
      hostEnv: 'OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318\n',
      ingestEnv: {
        GRAFANA_URL: 'https://example.grafana.net',
        GRAFANA_CLOUD_OTLP_ENDPOINT: `${origin}/otlp`,
        GRAFANA_CLOUD_INSTANCE_ID: '1986675',
        GRAFANA_CLOUD_API_TOKEN: 'glc_sync_export_secret'
      }
    });

    const chunks: string[] = [];
    const originalLog = console.log;
    const originalError = console.error;
    console.log = ((...args: unknown[]) => {
      chunks.push(args.map(String).join(' '));
    }) as typeof console.log;
    console.error = ((...args: unknown[]) => {
      chunks.push(args.map(String).join(' '));
    }) as typeof console.error;

    try {
      const command = parseKitArgv(['otel', 'sync'], {
        cwd: '/work',
        repoDir: '/work'
      });
      const code = await runKitCommand(command, {
        repoDir: '/work',
        homedir: home,
        env: {
          CURSOR_API_KEY: 'key_sync_export_secret',
          CURSOR_API_BASE_URL: origin
        }
      });
      const output = chunks.join('');
      const payload = seenLogs.join('\n');
      assert.equal(code, 0);
      assert.equal(seenLogs.length, 1);
      assert.match(payload, new RegExp(agentId));
      assert.match(payload, new RegExp(runId));
      assert.match(payload, /FINISHED/);
      assert.match(payload, /40220|6160/);
      assert.match(payload, /cloud_agent/);
      assert.doesNotMatch(payload, /Added README/);
      assert.doesNotMatch(output, /key_sync_export_secret|glc_sync_export_secret/);
    } finally {
      console.log = originalLog;
      console.error = originalError;
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });

  it('skips a terminal run until Cursor records usageUuid', async () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-otel-sync-nousage-'));
    const grafanaDir = path.join(home, '.config', 'waykit', 'grafana');
    const agentId = 'bc-00000000-0000-0000-0000-000000000002';
    const runId = 'run-00000000-0000-0000-0000-000000000002';
    const seenLogs: string[] = [];
    const server = http.createServer((req, res) => {
      const url = req.url ?? '';
      if (req.method === 'GET' && url.startsWith('/v1/agents?')) {
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ items: [{ id: agentId }] }));
        return;
      }
      if (req.method === 'GET' && url.startsWith(`/v1/agents/${agentId}/runs`)) {
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ items: [{ id: runId, agentId, status: 'FINISHED' }] }));
        return;
      }
      if (req.method === 'GET' && url.startsWith(`/v1/agents/${agentId}/usage`)) {
        res.setHeader('content-type', 'application/json');
        res.end(
          JSON.stringify({
            runs: [
              {
                id: runId,
                usage: {
                  inputTokens: 0,
                  outputTokens: 0,
                  cacheWriteTokens: 0,
                  cacheReadTokens: 0,
                  totalTokens: 0
                }
              }
            ]
          })
        );
        return;
      }
      if (req.method === 'POST' && url.endsWith('/v1/logs')) {
        req.resume();
        req.on('end', () => {
          seenLogs.push('posted');
          res.statusCode = 200;
          res.end();
        });
        return;
      }
      res.statusCode = 404;
      res.end();
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const origin = `http://127.0.0.1:${address.port}`;
    writeGrafanaApplyFiles({
      dir: grafanaDir,
      collectorYaml: 'receivers:\n  otlp: {}\n',
      hostEnv: 'OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318\n',
      ingestEnv: {
        GRAFANA_URL: 'https://example.grafana.net',
        GRAFANA_CLOUD_OTLP_ENDPOINT: `${origin}/otlp`,
        GRAFANA_CLOUD_INSTANCE_ID: '1986675',
        GRAFANA_CLOUD_API_TOKEN: 'glc_sync_nousage_secret'
      }
    });

    try {
      const command = parseKitArgv(['otel', 'sync'], { cwd: '/work', repoDir: '/work' });
      const code = await runKitCommand(command, {
        repoDir: '/work',
        homedir: home,
        env: { CURSOR_API_KEY: 'key_sync_nousage_secret', CURSOR_API_BASE_URL: origin }
      });
      assert.equal(code, 0);
      assert.equal(seenLogs.length, 0);
      const ledgerPath = path.join(grafanaDir, 'cloud-agent-sync.json');
      if (fs.existsSync(ledgerPath)) {
        assert.doesNotMatch(fs.readFileSync(ledgerPath, 'utf8'), new RegExp(runId));
      }
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });

  it('does not export the same Cloud Agent run twice', async () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-otel-sync-dedupe-'));
    const grafanaDir = path.join(home, '.config', 'waykit', 'grafana');
    const agentId = 'bc-00000000-0000-0000-0000-000000000003';
    const runId = 'run-00000000-0000-0000-0000-000000000003';
    let logPosts = 0;
    const server = http.createServer((req, res) => {
      const url = req.url ?? '';
      if (req.method === 'GET' && url.startsWith('/v1/agents?')) {
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ items: [{ id: agentId }] }));
        return;
      }
      if (req.method === 'GET' && url.startsWith(`/v1/agents/${agentId}/runs`)) {
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ items: [{ id: runId, agentId, status: 'ERROR' }] }));
        return;
      }
      if (req.method === 'GET' && url.startsWith(`/v1/agents/${agentId}/usage`)) {
        res.setHeader('content-type', 'application/json');
        res.end(
          JSON.stringify({
            runs: [
              {
                id: runId,
                usageUuid: '00000000-0000-0000-0000-000000000003',
                usage: {
                  inputTokens: 10,
                  outputTokens: 4,
                  cacheWriteTokens: 0,
                  cacheReadTokens: 0,
                  totalTokens: 14
                }
              }
            ]
          })
        );
        return;
      }
      if (req.method === 'POST' && url.endsWith('/v1/logs')) {
        req.resume();
        req.on('end', () => {
          logPosts += 1;
          res.statusCode = 200;
          res.end();
        });
        return;
      }
      res.statusCode = 404;
      res.end();
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const origin = `http://127.0.0.1:${address.port}`;
    writeGrafanaApplyFiles({
      dir: grafanaDir,
      collectorYaml: 'receivers:\n  otlp: {}\n',
      hostEnv: 'OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318\n',
      ingestEnv: {
        GRAFANA_URL: 'https://example.grafana.net',
        GRAFANA_CLOUD_OTLP_ENDPOINT: `${origin}/otlp`,
        GRAFANA_CLOUD_INSTANCE_ID: '1986675',
        GRAFANA_CLOUD_API_TOKEN: 'glc_sync_dedupe_secret'
      }
    });

    try {
      const command = parseKitArgv(['otel', 'sync'], { cwd: '/work', repoDir: '/work' });
      const ctx = {
        repoDir: '/work',
        homedir: home,
        env: { CURSOR_API_KEY: 'key_sync_dedupe_secret', CURSOR_API_BASE_URL: origin }
      };
      assert.equal(await runKitCommand(command, ctx), 0);
      assert.equal(await runKitCommand(command, ctx), 0);
      assert.equal(logPosts, 1);
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });

  it('skips an active Cloud Agent run even when usage is present', async () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-otel-sync-active-'));
    const grafanaDir = path.join(home, '.config', 'waykit', 'grafana');
    const agentId = 'bc-00000000-0000-0000-0000-000000000004';
    const runId = 'run-00000000-0000-0000-0000-000000000004';
    let logPosts = 0;
    const server = http.createServer((req, res) => {
      const url = req.url ?? '';
      if (req.method === 'GET' && url.startsWith('/v1/agents?')) {
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ items: [{ id: agentId }] }));
        return;
      }
      if (req.method === 'GET' && url.startsWith(`/v1/agents/${agentId}/runs`)) {
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ items: [{ id: runId, agentId, status: 'RUNNING' }] }));
        return;
      }
      if (req.method === 'GET' && url.startsWith(`/v1/agents/${agentId}/usage`)) {
        res.setHeader('content-type', 'application/json');
        res.end(
          JSON.stringify({
            runs: [
              {
                id: runId,
                usageUuid: '00000000-0000-0000-0000-000000000004',
                usage: {
                  inputTokens: 8,
                  outputTokens: 2,
                  cacheWriteTokens: 0,
                  cacheReadTokens: 0,
                  totalTokens: 10
                }
              }
            ]
          })
        );
        return;
      }
      if (req.method === 'POST' && url.endsWith('/v1/logs')) {
        req.resume();
        req.on('end', () => {
          logPosts += 1;
          res.statusCode = 200;
          res.end();
        });
        return;
      }
      res.statusCode = 404;
      res.end();
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const origin = `http://127.0.0.1:${address.port}`;
    writeGrafanaApplyFiles({
      dir: grafanaDir,
      collectorYaml: 'receivers:\n  otlp: {}\n',
      hostEnv: 'OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318\n',
      ingestEnv: {
        GRAFANA_URL: 'https://example.grafana.net',
        GRAFANA_CLOUD_OTLP_ENDPOINT: `${origin}/otlp`,
        GRAFANA_CLOUD_INSTANCE_ID: '1986675',
        GRAFANA_CLOUD_API_TOKEN: 'glc_sync_active_secret'
      }
    });

    try {
      const command = parseKitArgv(['otel', 'sync'], { cwd: '/work', repoDir: '/work' });
      const code = await runKitCommand(command, {
        repoDir: '/work',
        homedir: home,
        env: { CURSOR_API_KEY: 'key_sync_active_secret', CURSOR_API_BASE_URL: origin }
      });
      assert.equal(code, 0);
      assert.equal(logPosts, 0);
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });
});

describe('wk otel collect', () => {
  it('fails closed when ingest.env is missing and never prints a secret', async () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-otel-collect-'));
    const chunks: string[] = [];
    const originalError = console.error;
    console.error = ((...args: unknown[]) => {
      chunks.push(args.map(String).join(' '));
    }) as typeof console.error;

    try {
      const command = parseKitArgv(['otel', 'collect'], {
        cwd: '/work',
        repoDir: '/work'
      });
      const code = await runKitCommand(command, {
        repoDir: '/work',
        homedir: home,
        env: {}
      });
      const output = chunks.join('');
      assert.equal(code, 1);
      assert.match(output, /ingest\.env/);
      assert.doesNotMatch(output, /glsa_|glc_/);
    } finally {
      console.error = originalError;
    }
  });

  it('starts the collector with ingest file values and does not require exported GRAFANA_CLOUD vars', async () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-otel-collect-run-'));
    const grafanaDir = path.join(home, '.config', 'waykit', 'grafana');
    const binDir = path.join(home, 'bin');
    fs.mkdirSync(binDir, { recursive: true });
    writeGrafanaApplyFiles({
      dir: grafanaDir,
      collectorYaml: 'receivers:\n  otlp: {}\n',
      hostEnv: 'OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318\n',
      ingestEnv: {
        GRAFANA_URL: 'https://example.grafana.net',
        GRAFANA_CLOUD_OTLP_ENDPOINT: 'https://otlp-gateway-prod-gb-south-1.grafana.net/otlp',
        GRAFANA_CLOUD_INSTANCE_ID: '1986675',
        GRAFANA_CLOUD_API_TOKEN: 'glc_collect_secret'
      }
    });

    const fakeCollector = path.join(binDir, 'otelcol-contrib');
    fs.writeFileSync(
      fakeCollector,
      `#!/bin/sh
printf '%s\\n' "$GRAFANA_CLOUD_INSTANCE_ID" > "$HOME/collect-seen-id"
printf '%s\\n' "$GRAFANA_CLOUD_API_TOKEN" > "$HOME/collect-seen-token"
printf '%s\\n' "$GRAFANA_CLOUD_OTLP_ENDPOINT" > "$HOME/collect-seen-endpoint"
printf '%s\\n' "$@" > "$HOME/collect-seen-args"
`,
      { encoding: 'utf8', mode: 0o755 }
    );

    const chunks: string[] = [];
    const originalLog = console.log;
    const originalError = console.error;
    console.log = ((...args: unknown[]) => {
      chunks.push(args.map(String).join(' '));
    }) as typeof console.log;
    console.error = ((...args: unknown[]) => {
      chunks.push(args.map(String).join(' '));
    }) as typeof console.error;

    try {
      const command = parseKitArgv(['otel', 'collect'], {
        cwd: '/work',
        repoDir: '/work'
      });
      const code = await runKitCommand(command, {
        repoDir: '/work',
        homedir: home,
        env: { PATH: binDir, HOME: home }
      });
      const output = chunks.join('');
      assert.equal(code, 0);
      assert.equal(fs.readFileSync(path.join(home, 'collect-seen-id'), 'utf8').trim(), '1986675');
      assert.equal(
        fs.readFileSync(path.join(home, 'collect-seen-token'), 'utf8').trim(),
        'glc_collect_secret'
      );
      assert.equal(
        fs.readFileSync(path.join(home, 'collect-seen-endpoint'), 'utf8').trim(),
        'https://otlp-gateway-prod-gb-south-1.grafana.net/otlp'
      );
      assert.match(fs.readFileSync(path.join(home, 'collect-seen-args'), 'utf8'), /collector\.yaml/);
      assert.doesNotMatch(output, /glc_collect_secret/);
    } finally {
      console.log = originalLog;
      console.error = originalError;
    }
  });
});

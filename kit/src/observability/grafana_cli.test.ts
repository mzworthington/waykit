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

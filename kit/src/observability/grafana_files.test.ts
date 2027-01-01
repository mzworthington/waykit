import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  loadGrafanaIngestEnv,
  mergeGrafanaApplyEnv,
  writeGrafanaApplyFiles
} from './grafana_files.js';

describe('writeGrafanaApplyFiles', () => {
  it('writes collector, host env, and ingest env with owner-only secret permissions', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-grafana-'));
    const written = writeGrafanaApplyFiles({
      dir,
      collectorYaml: 'receivers:\n  otlp: {}\n',
      hostEnv: 'OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318\n',
      ingestEnv: {
        GRAFANA_URL: 'https://example.grafana.net',
        GRAFANA_CLOUD_OTLP_ENDPOINT: 'https://otlp-gateway-prod-gb-south-1.grafana.net/otlp',
        GRAFANA_CLOUD_INSTANCE_ID: '1938743',
        GRAFANA_CLOUD_API_TOKEN: 'glc_ingest_secret'
      }
    });

    assert.equal(fs.readFileSync(written.collectorPath, 'utf8').includes('otlp'), true);
    assert.equal(fs.readFileSync(written.hostEnvPath, 'utf8').includes('localhost:4318'), true);
    const ingest = fs.readFileSync(written.ingestEnvPath, 'utf8');
    assert.match(ingest, /GRAFANA_CLOUD_INSTANCE_ID=1938743/);
    assert.match(ingest, /GRAFANA_CLOUD_API_TOKEN=glc_ingest_secret/);
    const mode = fs.statSync(written.ingestEnvPath).mode & 0o777;
    assert.equal(mode, 0o600);
  });

  it('writes Cloud Agent and Automation OTLP secrets for the Cursor dashboard without putting them in host.env', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-grafana-cloud-'));
    const written = writeGrafanaApplyFiles({
      dir,
      collectorYaml: 'receivers:\n  otlp: {}\n',
      hostEnv: 'OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318\n',
      ingestEnv: {
        GRAFANA_URL: 'https://example.grafana.net',
        GRAFANA_CLOUD_OTLP_ENDPOINT: 'https://otlp-gateway-prod-gb-south-1.grafana.net/otlp',
        GRAFANA_CLOUD_INSTANCE_ID: '1986675',
        GRAFANA_CLOUD_API_TOKEN: 'glc_ingest_secret'
      }
    });

    const cloud = fs.readFileSync(written.cloudEnvPath, 'utf8');
    const expectedAuth = Buffer.from('1986675:glc_ingest_secret', 'utf8').toString('base64');
    assert.match(cloud, /^OTEL_EXPORTER_OTLP_ENDPOINT=https:\/\/otlp-gateway-prod-gb-south-1\.grafana\.net\/otlp$/m);
    assert.match(cloud, /^OTEL_EXPORTER_OTLP_PROTOCOL=http\/protobuf$/m);
    assert.match(cloud, /^OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE=cumulative$/m);
    assert.match(cloud, new RegExp(`^OTEL_EXPORTER_OTLP_HEADERS=Authorization=Basic ${expectedAuth}$`, 'm'));
    assert.equal(fs.statSync(written.cloudEnvPath).mode & 0o777, 0o600);
    assert.doesNotMatch(fs.readFileSync(written.hostEnvPath, 'utf8'), /glc_ingest_secret|Authorization=Basic/);
  });

  it('writes a collect wrapper that launchd can run and that loads ingest.env without embedding the token', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-grafana-collect-'));
    const dir = path.join(home, '.config', 'waykit', 'grafana');
    const binDir = path.join(home, 'bin');
    fs.mkdirSync(binDir, { recursive: true });
    const written = writeGrafanaApplyFiles({
      dir,
      collectorYaml: 'receivers:\n  otlp: {}\n',
      hostEnv: 'OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318\n',
      ingestEnv: {
        GRAFANA_URL: 'https://example.grafana.net',
        GRAFANA_CLOUD_OTLP_ENDPOINT: 'https://otlp-gateway-prod-gb-south-1.grafana.net/otlp',
        GRAFANA_CLOUD_INSTANCE_ID: '1986675',
        GRAFANA_CLOUD_API_TOKEN: 'glc_ingest_secret'
      }
    });

    const fakeCollector = path.join(binDir, 'otelcol-contrib');
    fs.writeFileSync(
      fakeCollector,
      `#!/bin/sh
printf '%s\\n' "$GRAFANA_CLOUD_INSTANCE_ID" > "$HOME/collect-seen-id"
printf '%s\\n' "$GRAFANA_CLOUD_API_TOKEN" > "$HOME/collect-seen-token"
printf '%s\\n' "$@" > "$HOME/collect-seen-args"
`,
      { encoding: 'utf8', mode: 0o755 }
    );

    assert.equal(written.collectScriptPath, path.join(dir, 'collect.sh'));
    assert.doesNotMatch(fs.readFileSync(written.collectScriptPath, 'utf8'), /glc_ingest_secret/);
    assert.equal(fs.statSync(written.collectScriptPath).mode & 0o777, 0o700);

    const ran = spawnSync('/bin/bash', [written.collectScriptPath], {
      encoding: 'utf8',
      env: { HOME: home, PATH: `${binDir}:/usr/bin:/bin` }
    });
    assert.equal(ran.status, 0, ran.stderr);
    assert.equal(fs.readFileSync(path.join(home, 'collect-seen-id'), 'utf8').trim(), '1986675');
    assert.equal(fs.readFileSync(path.join(home, 'collect-seen-token'), 'utf8').trim(), 'glc_ingest_secret');
    assert.match(fs.readFileSync(path.join(home, 'collect-seen-args'), 'utf8'), /collector\.yaml/);
  });
});

describe('loadGrafanaIngestEnv', () => {
  it('reuses a stored ingest token so apply does not mint a new secret', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-grafana-'));
    writeGrafanaApplyFiles({
      dir,
      collectorYaml: 'receivers:\n  otlp: {}\n',
      hostEnv: 'OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318\n',
      ingestEnv: {
        GRAFANA_URL: 'https://example.grafana.net',
        GRAFANA_CLOUD_OTLP_ENDPOINT: 'https://otlp-gateway-prod-gb-south-1.grafana.net/otlp',
        GRAFANA_CLOUD_INSTANCE_ID: '1938743',
        GRAFANA_CLOUD_API_TOKEN: 'glc_ingest_secret'
      }
    });

    const loaded = loadGrafanaIngestEnv(dir);
    assert.equal(loaded.GRAFANA_CLOUD_API_TOKEN, 'glc_ingest_secret');
    assert.equal(loaded.GRAFANA_URL, 'https://example.grafana.net');
  });
});

describe('mergeGrafanaApplyEnv', () => {
  it('fills missing Grafana env from the stored ingest file without overriding live env', () => {
    const merged = mergeGrafanaApplyEnv(
      { GRAFANA_SERVICE_TOKEN: 'glsa_live', GRAFANA_URL: 'https://live.grafana.net' },
      {
        GRAFANA_URL: 'https://stored.grafana.net',
        GRAFANA_CLOUD_API_TOKEN: 'glc_stored'
      }
    );
    assert.equal(merged.GRAFANA_URL, 'https://live.grafana.net');
    assert.equal(merged.GRAFANA_SERVICE_TOKEN, 'glsa_live');
    assert.equal(merged.GRAFANA_CLOUD_API_TOKEN, 'glc_stored');
  });
});

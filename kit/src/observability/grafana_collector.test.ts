import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { loadGrafanaCollectorConfig } from './grafana_collector.js';

const collectorYamlPath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'grafana-collector.yaml'
);

interface CollectorYaml {
  receivers?: {
    otlp?: {
      protocols?: {
        grpc?: { endpoint?: string };
        http?: { endpoint?: string };
      };
    };
  };
  processors?: {
    'attributes/redact'?: {
      actions?: Array<{ key?: string; action?: string }>;
    };
  };
  extensions?: {
    'basicauth/grafana'?: {
      client_auth?: { username?: string; password?: string };
    };
  };
  exporters?: {
    'otlphttp/grafana'?: { endpoint?: string };
  };
}

describe('loadGrafanaCollectorConfig', () => {
  it('loads a lintable collector YAML file that forwards OTLP and redacts prompts', () => {
    assert.equal(fs.existsSync(collectorYamlPath), true);
    const fromDisk = fs.readFileSync(collectorYamlPath, 'utf8');
    const loaded = loadGrafanaCollectorConfig();
    assert.equal(loaded, fromDisk);

    const doc = parseYaml(fromDisk) as CollectorYaml;
    assert.equal(doc.receivers?.otlp?.protocols?.http?.endpoint, '0.0.0.0:4318');
    assert.equal(doc.receivers?.otlp?.protocols?.grpc?.endpoint, '0.0.0.0:4317');
    assert.equal(
      doc.extensions?.['basicauth/grafana']?.client_auth?.username,
      '${env:GRAFANA_CLOUD_INSTANCE_ID}'
    );
    assert.equal(
      doc.extensions?.['basicauth/grafana']?.client_auth?.password,
      '${env:GRAFANA_CLOUD_API_TOKEN}'
    );
    assert.equal(
      doc.exporters?.['otlphttp/grafana']?.endpoint,
      '${env:GRAFANA_CLOUD_OTLP_ENDPOINT}'
    );
    const redacted = (doc.processors?.['attributes/redact']?.actions ?? []).map((item) => item.key);
    assert.equal(redacted.includes('gen_ai.prompt'), true);
    assert.equal(redacted.includes('gen_ai.completion'), true);
    assert.doesNotMatch(fromDisk, /glsa_|glc_/);
  });
});

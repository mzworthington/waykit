import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadHostOtelEnv } from './grafana_hosts.js';

const hostEnvPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'grafana-host.env');

describe('loadHostOtelEnv', () => {
  it('loads laptop host OTLP settings from an env file with prompt capture left off', () => {
    assert.equal(fs.existsSync(hostEnvPath), true);
    const fromDisk = fs.readFileSync(hostEnvPath, 'utf8');
    const loaded = loadHostOtelEnv();
    assert.equal(loaded, fromDisk);
    assert.match(fromDisk, /^OTEL_EXPORTER_OTLP_ENDPOINT=http:\/\/localhost:4318$/m);
    assert.match(fromDisk, /^OTEL_EXPORTER_OTLP_PROTOCOL=http\/protobuf$/m);
    assert.match(fromDisk, /^CLAUDE_CODE_ENABLE_TELEMETRY=1$/m);
    assert.match(fromDisk, /^ANTIGRAVITY_OTEL_ENABLED=true$/m);
    assert.match(fromDisk, /^ANTIGRAVITY_OTEL_EXPORTER_OTLP_ENDPOINT=http:\/\/localhost:4318$/m);
    assert.doesNotMatch(fromDisk, /glsa_|glc_|GRAFANA_CLOUD_API_TOKEN=/);
  });
});

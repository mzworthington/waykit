import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const kitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

function read(rel: string): string {
  return fs.readFileSync(path.join(kitRoot, rel), 'utf8');
}

describe('Grafana coding-agent observability notes', () => {
  const sop = read('SOPs/coding-agent-observability.md');

  it('names Grafana Cloud and OTLP as the operator default', () => {
    assert.match(sop, /Grafana Cloud/);
    assert.match(sop, /OTLP/);
    assert.match(sop, /GRAFANA_CLOUD_OTLP_ENDPOINT/);
    assert.match(sop, /GRAFANA_CLOUD_INSTANCE_ID/);
    assert.match(sop, /GRAFANA_CLOUD_API_TOKEN/);
    assert.match(sop, /wk otel probe/);
    assert.doesNotMatch(sop, /GRAFANA_CLOUD_API_TOKEN=[A-Za-z0-9_-]{8,}/);
  });

  it('records SigNoz as the previous laptop store', () => {
    assert.match(sop, /[Pp]revious/);
    assert.match(sop, /SigNoz/);
    assert.doesNotMatch(sop, /Operator-machine default: community \[SigNoz\]/);
  });

  it('keeps PostHog as product analytics and Grafana as agent traces', () => {
    assert.match(sop, /PostHog/);
    assert.match(sop, /product/i);
    assert.match(sop, /agent traces|coding-agent/i);
  });

  it('gives each host a Grafana-bound OTLP path', () => {
    assert.match(sop, /Claude Code/);
    assert.match(sop, /Cursor/);
    assert.match(sop, /Copilot/);
    assert.match(sop, /Gemini CLI/);
    assert.match(sop, /logPrompts/);
    assert.match(sop, /Antigravity/);
    assert.match(sop, /ANTIGRAVITY_OTEL/);
    assert.match(sop, /Cloud Agent/);
    assert.match(sop, /localhost:4318/);
    assert.match(sop, /wk otel sync/);
  });

  it('documents hook log rotation', () => {
    assert.match(sop, /wk hooks rotate-otel-log/);
    assert.match(sop, /cursor_otel_hook\.log/);
  });
});

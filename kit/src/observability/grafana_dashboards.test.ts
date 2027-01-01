import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  applyAgentDashboards,
  loadAgentDashboards,
  writeAgentDashboardFiles
} from './grafana_dashboards.js';

describe('loadAgentDashboards', () => {
  it('loads coded agent dashboards with stable uids and no secrets', () => {
    const dashboards = loadAgentDashboards();
    const uids = dashboards.map((item) => item.uid).sort();
    assert.deepEqual(uids, [
      'waykit-agents-conversation',
      'waykit-agents-health',
      'waykit-agents-overview',
      'waykit-agents-runtime'
    ]);
    for (const dashboard of dashboards) {
      assert.ok(dashboard.title.length > 0);
      assert.equal(dashboard.payload.uid, dashboard.uid);
      assert.doesNotMatch(JSON.stringify(dashboard.payload), /glsa_|glc_|GRAFANA_SERVICE_TOKEN/);
    }
  });

  it('queries Cloud Agent and Automation activity from Grafana logs', () => {
    const overview = loadAgentDashboards().find((item) => item.uid === 'waykit-agents-overview');
    assert.ok(overview);
    const payload = JSON.stringify(overview.payload);
    assert.match(payload, /grafanacloud-logs/);
    assert.match(payload, /cursor.surface/);
    assert.match(payload, /cloud_agent/);
    assert.match(payload, /cursor.entrypoint/);
    assert.match(payload, /automation/);
  });

  it('queries Cursor and Antigravity host traces on the overview dashboard', () => {
    const overview = loadAgentDashboards().find((item) => item.uid === 'waykit-agents-overview');
    assert.ok(overview);
    const payload = JSON.stringify(overview.payload);
    assert.match(payload, /cursor-agent/);
    assert.match(payload, /antigravity/);
    assert.doesNotMatch(payload, /claude_code_token_usage/);
    assert.doesNotMatch(payload, /claude_code_cost_usage/);
  });

  it('groups Cursor sessions and Antigravity conversations on the conversation dashboard', () => {
    const conversation = loadAgentDashboards().find(
      (item) => item.uid === 'waykit-agents-conversation'
    );
    assert.ok(conversation);
    const payload = JSON.stringify(conversation.payload);
    assert.match(payload, /langsmith\.trace\.session_id/);
    assert.match(payload, /gen_ai\.conversation\.id/);
  });

  it('lists Tempo TraceQL search results as tables', () => {
    for (const dashboard of loadAgentDashboards()) {
      const panels = dashboard.payload.panels as Array<{
        type?: string;
        datasource?: { type?: string };
        targets?: Array<{ query?: string }>;
      }>;
      for (const panel of panels) {
        if (panel.datasource?.type !== 'tempo') continue;
        const query = panel.targets?.[0]?.query ?? '';
        if (query.includes('|')) continue;
        assert.equal(panel.type, 'table', `${dashboard.uid} ${query}`);
      }
    }
  });

  it('queries Cursor hook events and Antigravity runtime spans', () => {
    const runtime = loadAgentDashboards().find((item) => item.uid === 'waykit-agents-runtime');
    assert.ok(runtime);
    const payload = JSON.stringify(runtime.payload);
    assert.match(payload, /name =~ \\"cursor/);
    assert.match(payload, /agy\.hook\.event|antigravity/);
    assert.match(payload, /gen_ai\.request\.model/);
    assert.match(payload, /gen_ai\.tool\.name/);
  });

  it('asks Tempo for trace search tables rather than span timeseries', () => {
    const overview = loadAgentDashboards().find((item) => item.uid === 'waykit-agents-overview');
    assert.ok(overview);
    const panels = overview.payload.panels as Array<{
      datasource?: { type?: string };
      targets?: Array<{ tableType?: string }>;
    }>;
    const tempo = panels.find((panel) => panel.datasource?.type === 'tempo');
    assert.equal(tempo?.targets?.[0]?.tableType, 'traces');
  });

  it('renders Cloud Agent and Automation log queries as log panels', () => {
    const overview = loadAgentDashboards().find((item) => item.uid === 'waykit-agents-overview');
    assert.ok(overview);
    const panels = overview.payload.panels as Array<{
      title?: string;
      type?: string;
      datasource?: { type?: string };
    }>;
    const logs = panels.filter((panel) => panel.datasource?.type === 'loki');
    assert.equal(logs.length, 2);
    for (const panel of logs) {
      assert.equal(panel.type, 'logs', panel.title);
    }
  });

  it('shows Cursor and Antigravity host health and keeps Claude spend secondary', () => {
    const health = loadAgentDashboards().find((item) => item.uid === 'waykit-agents-health');
    assert.ok(health);
    const payload = JSON.stringify(health.payload);
    assert.match(payload, /cursor-agent/);
    assert.match(payload, /antigravity/);
    assert.match(payload, /claude_code_token_usage/);
  });
});

describe('writeAgentDashboardFiles', () => {
  it('writes coded dashboards as JSON files Git Sync can provision', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-dashboards-'));
    const written = writeAgentDashboardFiles(dir);
    assert.equal(written.length, 4);
    for (const file of written) {
      const payload = JSON.parse(fs.readFileSync(file, 'utf8')) as { uid?: string };
      assert.ok(payload.uid?.startsWith('waykit-agents-'));
      assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /glsa_|glc_/);
    }
  });
});

describe('applyAgentDashboards', () => {
  it('creates the Waykit folder and upserts every coded dashboard', async () => {
    const posted: string[] = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (url.endsWith('/api/folders/waykit-agents') && method === 'GET') {
        return new Response('missing', { status: 404 });
      }
      if (url.endsWith('/api/folders') && method === 'POST') {
        return jsonResponse({ uid: 'waykit-agents', title: 'Waykit agents' });
      }
      if (url.endsWith('/api/dashboards/db') && method === 'POST') {
        const body = JSON.parse(String(init?.body ?? '{}')) as {
          dashboard?: { uid?: string };
          overwrite?: boolean;
        };
        posted.push(body.dashboard?.uid ?? '');
        assert.equal(body.overwrite, true);
        return jsonResponse({ status: 'success', uid: body.dashboard?.uid });
      }
      return new Response('missing', { status: 404 });
    };

    const result = await applyAgentDashboards(
      { url: 'https://example.grafana.net', token: 'glsa_test_token_value' },
      fetchImpl
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(posted.sort(), [
      'waykit-agents-conversation',
      'waykit-agents-health',
      'waykit-agents-overview',
      'waykit-agents-runtime'
    ]);
    assert.equal(result.applied, 4);
    assert.doesNotMatch(result.message, /glsa_test_token_value/);
  });
});

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}

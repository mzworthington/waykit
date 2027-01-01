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
      targets?: Array<{ tableType?: string; query?: string }>;
    }>;
    const search = panels.find(
      (panel) =>
        panel.datasource?.type === 'tempo' && !(panel.targets?.[0]?.query ?? '').includes('|')
    );
    assert.equal(search?.targets?.[0]?.tableType, 'traces');
  });

  it('renders Cloud Agent and Automation log queries as log panels', () => {
    const overview = loadAgentDashboards().find((item) => item.uid === 'waykit-agents-overview');
    assert.ok(overview);
    const panels = overview.payload.panels as Array<{
      title?: string;
      type?: string;
      datasource?: { type?: string };
    }>;
    const logs = panels.filter(
      (panel) =>
        panel.datasource?.type === 'loki' &&
        (panel.title === 'Cloud Agents' || panel.title === 'Automations')
    );
    assert.equal(logs.length, 2);
    for (const panel of logs) {
      assert.equal(panel.type, 'logs', panel.title);
    }
  });

  it('charts host activity on the overview dashboard as a TraceQL metrics timeseries', () => {
    const overview = loadAgentDashboards().find((item) => item.uid === 'waykit-agents-overview');
    assert.ok(overview);
    const panels = overview.payload.panels as Array<{
      type?: string;
      datasource?: { type?: string };
      targets?: Array<{ query?: string }>;
    }>;
    const chart = panels.find(
      (panel) =>
        panel.type === 'timeseries' &&
        panel.datasource?.type === 'tempo' &&
        (panel.targets?.[0]?.query ?? '').includes('| rate()')
    );
    assert.ok(chart, 'overview needs a host activity rate chart');
    assert.match(chart.targets?.[0]?.query ?? '', /resource\.service\.name/);
  });

  it('charts model usage on the overview dashboard', () => {
    const overview = loadAgentDashboards().find((item) => item.uid === 'waykit-agents-overview');
    assert.ok(overview);
    const payload = JSON.stringify(overview.payload);
    assert.match(payload, /gen_ai\.request\.model/);
    const panels = overview.payload.panels as Array<{
      type?: string;
      targets?: Array<{ query?: string }>;
    }>;
    const models = panels.find((panel) =>
      (panel.targets?.[0]?.query ?? '').includes('gen_ai.request.model')
    );
    assert.ok(models);
    assert.ok(models.type === 'timeseries' || models.type === 'barchart' || models.type === 'piechart');
  });

  it('shows Cloud Agent token totals and token charts on the overview dashboard', () => {
    const overview = loadAgentDashboards().find((item) => item.uid === 'waykit-agents-overview');
    assert.ok(overview);
    const payload = JSON.stringify(overview.payload);
    assert.match(payload, /gen_ai_usage_input_tokens|cursor_usage_total_tokens/);
    const panels = overview.payload.panels as Array<{ type?: string; title?: string }>;
    assert.ok(panels.some((panel) => panel.type === 'stat'));
    assert.ok(
      panels.some(
        (panel) =>
          panel.type === 'timeseries' && (panel.title ?? '').toLowerCase().includes('token')
      )
    );
  });

  it('ranks tool calls on the overview dashboard as a bar chart', () => {
    const overview = loadAgentDashboards().find((item) => item.uid === 'waykit-agents-overview');
    assert.ok(overview);
    const panels = overview.payload.panels as Array<{
      type?: string;
      targets?: Array<{ query?: string }>;
    }>;
    const tools = panels.find(
      (panel) =>
        panel.type === 'barchart' &&
        (panel.targets?.[0]?.query ?? '').includes('gen_ai.tool.name')
    );
    assert.ok(tools, 'overview needs a tool bar chart');
  });

  it('shows model share on the overview dashboard as a pie chart', () => {
    const overview = loadAgentDashboards().find((item) => item.uid === 'waykit-agents-overview');
    assert.ok(overview);
    const panels = overview.payload.panels as Array<{
      type?: string;
      targets?: Array<{ query?: string }>;
    }>;
    const share = panels.find(
      (panel) =>
        panel.type === 'piechart' &&
        (panel.targets?.[0]?.query ?? '').includes('gen_ai.request.model')
    );
    assert.ok(share, 'overview needs a model share pie chart');
  });

  it('charts Cloud Agent run status on the overview dashboard', () => {
    const overview = loadAgentDashboards().find((item) => item.uid === 'waykit-agents-overview');
    assert.ok(overview);
    const payload = JSON.stringify(overview.payload);
    assert.match(payload, /cursor_run_status/);
    const panels = overview.payload.panels as Array<{
      type?: string;
      targets?: Array<{ expr?: string }>;
    }>;
    const status = panels.find(
      (panel) =>
        (panel.type === 'piechart' || panel.type === 'barchart' || panel.type === 'stat') &&
        (panel.targets?.[0]?.expr ?? '').includes('cursor_run_status')
    );
    assert.ok(status, 'overview needs a Cloud Agent run status widget');
  });

  it('charts Cloud Agent input and output tokens separately on the overview dashboard', () => {
    const overview = loadAgentDashboards().find((item) => item.uid === 'waykit-agents-overview');
    assert.ok(overview);
    const payload = JSON.stringify(overview.payload);
    assert.match(payload, /gen_ai_usage_input_tokens/);
    assert.match(payload, /gen_ai_usage_output_tokens/);
  });

  it('charts Cursor hook event rates on the runtime dashboard', () => {
    const runtime = loadAgentDashboards().find((item) => item.uid === 'waykit-agents-runtime');
    assert.ok(runtime);
    const panels = runtime.payload.panels as Array<{
      type?: string;
      targets?: Array<{ query?: string }>;
    }>;
    const hooks = panels.find(
      (panel) =>
        panel.type === 'timeseries' &&
        (panel.targets?.[0]?.query ?? '').includes('cursor') &&
        (panel.targets?.[0]?.query ?? '').includes('|')
    );
    assert.ok(hooks, 'runtime needs a Cursor hook rate chart');
  });

  it('charts error rate and host latency on the health dashboard', () => {
    const health = loadAgentDashboards().find((item) => item.uid === 'waykit-agents-health');
    assert.ok(health);
    const panels = health.payload.panels as Array<{
      type?: string;
      targets?: Array<{ query?: string }>;
    }>;
    const errors = panels.find(
      (panel) =>
        (panel.type === 'timeseries' || panel.type === 'stat') &&
        (panel.targets?.[0]?.query ?? '').includes('status = error')
    );
    const latency = panels.find((panel) =>
      (panel.targets?.[0]?.query ?? '').includes('quantile_over_time(duration')
    );
    assert.ok(errors, 'health needs an error rate widget');
    assert.ok(latency, 'health needs a latency chart');
  });

  it('charts conversation activity on the conversation dashboard', () => {
    const conversation = loadAgentDashboards().find(
      (item) => item.uid === 'waykit-agents-conversation'
    );
    assert.ok(conversation);
    const panels = conversation.payload.panels as Array<{
      type?: string;
      targets?: Array<{ query?: string; expr?: string }>;
    }>;
    const chart = panels.find((panel) => {
      const query = `${panel.targets?.[0]?.query ?? ''} ${panel.targets?.[0]?.expr ?? ''}`;
      return (
        (panel.type === 'timeseries' || panel.type === 'barchart') &&
        (query.includes('langsmith.trace.session_id') ||
          query.includes('cursor_conversation_id') ||
          query.includes('gen_ai.conversation.id'))
      );
    });
    assert.ok(chart, 'conversation needs an activity chart');
  });

  it('leads the overview dashboard with host and token stat widgets', () => {
    const overview = loadAgentDashboards().find((item) => item.uid === 'waykit-agents-overview');
    assert.ok(overview);
    const panels = overview.payload.panels as Array<{
      type?: string;
      gridPos?: { y?: number };
      targets?: Array<{ query?: string; expr?: string }>;
    }>;
    const top = panels.filter((panel) => (panel.gridPos?.y ?? 99) === 0);
    assert.ok(top.length >= 3);
    assert.ok(top.every((panel) => panel.type === 'stat'));
    const queries = top
      .map((panel) => `${panel.targets?.[0]?.query ?? ''} ${panel.targets?.[0]?.expr ?? ''}`)
      .join(' ');
    assert.match(queries, /cursor-agent/);
    assert.match(queries, /antigravity/);
    assert.match(queries, /cursor_usage_total_tokens|gen_ai_usage_input_tokens/);
  });

  it('charts Antigravity chat models from span names on the overview dashboard', () => {
    const overview = loadAgentDashboards().find((item) => item.uid === 'waykit-agents-overview');
    assert.ok(overview);
    const panels = overview.payload.panels as Array<{
      type?: string;
      targets?: Array<{ query?: string }>;
    }>;
    const chatModels = panels.find((panel) => {
      const query = panel.targets?.[0]?.query ?? '';
      return (
        (panel.type === 'timeseries' || panel.type === 'barchart' || panel.type === 'piechart') &&
        query.includes('antigravity') &&
        query.includes('chat')
      );
    });
    assert.ok(chatModels, 'overview needs an Antigravity chat model chart');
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

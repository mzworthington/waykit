import fs from 'node:fs';
import path from 'node:path';
import { grafanaJson } from './grafana_stack.js';

export interface AgentDashboard {
  uid: string;
  title: string;
  payload: Record<string, unknown>;
}

const FOLDER_UID = 'waykit-agents';
const FOLDER_TITLE = 'Waykit agents';

interface PanelSpec {
  id: number;
  title: string;
  type: 'timeseries' | 'table' | 'stat' | 'logs';
  datasourceUid: string;
  datasourceType: 'tempo' | 'prometheus' | 'loki';
  expr: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export function loadAgentDashboards(): AgentDashboard[] {
  return [
    overviewDashboard(),
    conversationDashboard(),
    runtimeDashboard(),
    healthDashboard()
  ];
}

export function writeAgentDashboardFiles(dir: string): string[] {
  fs.mkdirSync(dir, { recursive: true });
  return loadAgentDashboards().map((dashboard) => {
    const file = path.join(dir, `${dashboard.uid}.json`);
    fs.writeFileSync(file, `${JSON.stringify(dashboard.payload, null, 2)}\n`, 'utf8');
    return file;
  });
}

export async function applyAgentDashboards(
  config: { url: string; token: string },
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: true; applied: number; message: string } | { ok: false; reason: string }> {
  const folder = await grafanaJson<{ uid?: string }>(
    config,
    `/api/folders/${FOLDER_UID}`,
    fetchImpl
  );
  if (!folder.ok) {
    const created = await grafanaJson<{ uid?: string }>(config, '/api/folders', fetchImpl, {
      method: 'POST',
      body: JSON.stringify({ uid: FOLDER_UID, title: FOLDER_TITLE })
    });
    if (!created.ok) return created;
  }

  const dashboards = loadAgentDashboards();
  for (const dashboard of dashboards) {
    const saved = await grafanaJson<{ status?: string }>(config, '/api/dashboards/db', fetchImpl, {
      method: 'POST',
      body: JSON.stringify({
        dashboard: dashboard.payload,
        folderUid: FOLDER_UID,
        overwrite: true
      })
    });
    if (!saved.ok) return saved;
  }

  return {
    ok: true,
    applied: dashboards.length,
    message: `Applied ${dashboards.length} agent dashboards to Grafana.`
  };
}

function overviewDashboard(): AgentDashboard {
  return dashboard('waykit-agents-overview', 'Agent overview', [
    tempoPanel(1, 'Traces by host', '{ resource.service.name != "" }', 0, 0, 12, 8),
    tempoPanel(2, 'Tool calls', '{ span.gen_ai.tool.name != "" }', 12, 0, 12, 8),
    tempoPanel(3, 'Cursor traces', '{ resource.service.name = "cursor-agent" }', 0, 8, 12, 8),
    tempoPanel(
      4,
      'Antigravity traces',
      '{ resource.service.name =~ "antigravity.*" }',
      12,
      8,
      12,
      8
    ),
    lokiPanel(
      5,
      'Cloud Agents',
      '{service_name="cursor"} |= "cursor.surface" |= "cloud_agent"',
      0,
      16,
      12,
      8
    ),
    lokiPanel(
      6,
      'Automations',
      '{service_name="cursor"} |= "cursor.entrypoint" |= "automation"',
      12,
      16,
      12,
      8
    )
  ]);
}

function conversationDashboard(): AgentDashboard {
  return dashboard('waykit-agents-conversation', 'Agent conversation', [
    tempoPanel(
      1,
      'Conversation traces',
      '{ span.langsmith.trace.session_id != "" || span.gen_ai.conversation.id != "" || span.cursor.conversation.id != "" }',
      0,
      0,
      24,
      10
    ),
    tempoTable(2, 'Recent conversations', '{ resource.service.name != "" }', 0, 10, 24, 10)
  ]);
}

function runtimeDashboard(): AgentDashboard {
  return dashboard('waykit-agents-runtime', 'Agent runtime', [
    tempoPanel(1, 'Cursor hook events', '{ name =~ "cursor.*" }', 0, 0, 12, 8),
    tempoPanel(
      2,
      'Antigravity runtime',
      '{ span.agy.hook.event != "" || resource.service.name =~ "antigravity.*" }',
      12,
      0,
      12,
      8
    ),
    tempoPanel(3, 'Tool calls', '{ span.gen_ai.tool.name != "" }', 0, 8, 12, 8),
    tempoPanel(4, 'Model generations', '{ span.gen_ai.request.model != "" }', 12, 8, 12, 8)
  ]);
}

function healthDashboard(): AgentDashboard {
  return dashboard('waykit-agents-health', 'Agent health', [
    tempoPanel(1, 'Cursor activity', '{ resource.service.name = "cursor-agent" }', 0, 0, 12, 8),
    tempoPanel(2, 'Antigravity activity', '{ resource.service.name =~ "antigravity.*" }', 12, 0, 12, 8),
    tempoTable(3, 'Possible runaway loops', '{ span.gen_ai.tool.name != "" }', 0, 8, 12, 8),
    tempoTable(4, 'Error spans', '{ status = error }', 12, 8, 12, 8),
    promPanel(5, 'Weekly token spend', 'sum(increase(claude_code_token_usage[7d]))', 0, 16, 24, 8)
  ]);
}

function dashboard(uid: string, title: string, panels: PanelSpec[]): AgentDashboard {
  return {
    uid,
    title,
    payload: {
      uid,
      title,
      tags: ['waykit', 'coding-agents'],
      timezone: 'browser',
      schemaVersion: 39,
      refresh: '30s',
      time: { from: 'now-6h', to: 'now' },
      panels: panels.map(toPanel)
    }
  };
}

function tempoPanel(
  id: number,
  title: string,
  expr: string,
  x: number,
  y: number,
  w: number,
  h: number
): PanelSpec {
  return {
    id,
    title,
    type: 'table',
    datasourceUid: 'grafanacloud-traces',
    datasourceType: 'tempo',
    expr,
    x,
    y,
    w,
    h
  };
}

function tempoTable(
  id: number,
  title: string,
  expr: string,
  x: number,
  y: number,
  w: number,
  h: number
): PanelSpec {
  return { ...tempoPanel(id, title, expr, x, y, w, h), type: 'table' };
}

function lokiPanel(
  id: number,
  title: string,
  expr: string,
  x: number,
  y: number,
  w: number,
  h: number
): PanelSpec {
  return {
    id,
    title,
    type: 'logs',
    datasourceUid: 'grafanacloud-logs',
    datasourceType: 'loki',
    expr,
    x,
    y,
    w,
    h
  };
}

function promPanel(
  id: number,
  title: string,
  expr: string,
  x: number,
  y: number,
  w: number,
  h: number
): PanelSpec {
  return {
    id,
    title,
    type: title.includes('cost') || title.includes('spend') ? 'stat' : 'timeseries',
    datasourceUid: 'grafanacloud-prom',
    datasourceType: 'prometheus',
    expr,
    x,
    y,
    w,
    h
  };
}

function toPanel(panel: PanelSpec): Record<string, unknown> {
  const datasource = { type: panel.datasourceType, uid: panel.datasourceUid };
  const target = lokiOrMetricTarget(panel, datasource);
  return {
    id: panel.id,
    title: panel.title,
    type: panel.type,
    datasource,
    gridPos: { x: panel.x, y: panel.y, w: panel.w, h: panel.h },
    targets: [target]
  };
}

function lokiOrMetricTarget(
  panel: PanelSpec,
  datasource: { type: PanelSpec['datasourceType']; uid: string }
): Record<string, unknown> {
  switch (panel.datasourceType) {
    case 'tempo':
      return {
        datasource,
        queryType: 'traceql',
        query: panel.expr,
        tableType: 'traces',
        refId: 'A',
        limit: 20
      };
    case 'loki':
      return {
        datasource,
        expr: panel.expr,
        refId: 'A',
        queryType: 'range'
      };
    case 'prometheus':
      return {
        datasource,
        expr: panel.expr,
        refId: 'A',
        legendFormat: '{{type}}'
      };
    default: {
      const exhaustive: never = panel.datasourceType;
      return exhaustive;
    }
  }
}

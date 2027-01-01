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
  type: 'timeseries' | 'table' | 'stat' | 'logs' | 'barchart' | 'piechart';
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
    tempoStatPanel(
      15,
      'Cursor spans',
      '{ resource.service.name = "cursor-agent" } | count_over_time()',
      0,
      0,
      6,
      4
    ),
    tempoStatPanel(
      16,
      'Antigravity spans',
      '{ resource.service.name =~ "antigravity.*" } | count_over_time()',
      6,
      0,
      6,
      4
    ),
    tempoStatPanel(
      17,
      'Tool calls',
      '{ span.gen_ai.tool.name != "" } | count_over_time()',
      12,
      0,
      6,
      4
    ),
    lokiStatPanel(
      9,
      'Cloud Agent tokens',
      'sum(sum_over_time({service_name="cursor"} | unwrap cursor_usage_total_tokens [$__range]))',
      18,
      0,
      6,
      4
    ),
    tempoMetricsPanel(
      7,
      'Host activity rate',
      '{ resource.service.name != "" } | rate() by (resource.service.name)',
      0,
      4,
      12,
      8
    ),
    tempoMetricsPanel(
      8,
      'Models',
      '{ span.gen_ai.request.model != "" } | rate() by (span.gen_ai.request.model)',
      12,
      4,
      12,
      8
    ),
    lokiTimeseriesPanel(
      10,
      'Cloud Agent input tokens over time',
      'sum(sum_over_time({service_name="cursor"} | unwrap gen_ai_usage_input_tokens [$__interval]))',
      0,
      12,
      12,
      8
    ),
    lokiTimeseriesPanel(
      14,
      'Cloud Agent output tokens over time',
      'sum(sum_over_time({service_name="cursor"} | unwrap gen_ai_usage_output_tokens [$__interval]))',
      12,
      12,
      12,
      8
    ),
    tempoBarPanel(
      11,
      'Top tools',
      '{ span.gen_ai.tool.name != "" } | count_over_time() by (span.gen_ai.tool.name)',
      0,
      20,
      8,
      8
    ),
    tempoPiePanel(
      12,
      'Model share',
      '{ span.gen_ai.request.model != "" } | count_over_time() by (span.gen_ai.request.model)',
      8,
      20,
      8,
      8
    ),
    lokiPiePanel(
      13,
      'Cloud Agent run status',
      'sum by (cursor_run_status) (count_over_time({service_name="cursor"} | cursor_run_status != "" [$__range]))',
      16,
      20,
      8,
      8
    ),
    tempoBarPanel(
      18,
      'Antigravity chat models',
      '{ resource.service.name =~ "antigravity.*" && name =~ "chat .*" } | count_over_time() by (name)',
      0,
      28,
      24,
      8
    ),
    tempoPanel(1, 'Traces by host', '{ resource.service.name != "" }', 0, 36, 12, 8),
    tempoPanel(2, 'Tool call traces', '{ span.gen_ai.tool.name != "" }', 12, 36, 12, 8),
    tempoPanel(3, 'Cursor traces', '{ resource.service.name = "cursor-agent" }', 0, 44, 12, 8),
    tempoPanel(
      4,
      'Antigravity traces',
      '{ resource.service.name =~ "antigravity.*" }',
      12,
      44,
      12,
      8
    ),
    lokiPanel(
      5,
      'Cloud Agents',
      '{service_name="cursor"} |= "cursor.surface" |= "cloud_agent"',
      0,
      52,
      12,
      8
    ),
    lokiPanel(
      6,
      'Automations',
      '{service_name="cursor"} |= "cursor.entrypoint" |= "automation"',
      12,
      52,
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
    tempoTable(2, 'Recent conversations', '{ resource.service.name != "" }', 0, 10, 24, 10),
    tempoMetricsPanel(
      3,
      'Cursor session rate',
      '{ span.langsmith.trace.session_id != "" } | rate() by (span.langsmith.trace.session_id)',
      0,
      20,
      12,
      8
    ),
    lokiBarPanel(
      4,
      'Cloud Agent tokens by conversation',
      'topk(10, sum by (cursor_conversation_id) (sum_over_time({service_name="cursor"} | unwrap gen_ai_usage_input_tokens [$__range])))',
      12,
      20,
      12,
      8
    )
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
    tempoPanel(4, 'Model generations', '{ span.gen_ai.request.model != "" }', 12, 8, 12, 8),
    tempoMetricsPanel(
      5,
      'Cursor hook rate',
      '{ name =~ "cursor.*" } | rate() by (name)',
      0,
      16,
      12,
      8
    ),
    tempoBarPanel(
      6,
      'Cursor hook latency',
      '{ resource.service.name = "cursor-agent" } | quantile_over_time(duration, .95) by (name)',
      12,
      16,
      12,
      8
    ),
    tempoMetricsPanel(
      7,
      'Antigravity span rate',
      '{ resource.service.name =~ "antigravity.*" } | rate() by (name)',
      0,
      24,
      12,
      8
    ),
    tempoMetricsPanel(
      8,
      'Model token usage',
      '{ span.gen_ai.usage.input_tokens != nil } | sum_over_time(span.gen_ai.usage.input_tokens) by (span.gen_ai.request.model)',
      12,
      24,
      12,
      8
    )
  ]);
}

function healthDashboard(): AgentDashboard {
  return dashboard('waykit-agents-health', 'Agent health', [
    tempoPanel(1, 'Cursor activity', '{ resource.service.name = "cursor-agent" }', 0, 0, 12, 8),
    tempoPanel(2, 'Antigravity activity', '{ resource.service.name =~ "antigravity.*" }', 12, 0, 12, 8),
    tempoTable(3, 'Possible runaway loops', '{ span.gen_ai.tool.name != "" }', 0, 8, 12, 8),
    tempoTable(4, 'Error spans', '{ status = error }', 12, 8, 12, 8),
    tempoMetricsPanel(
      6,
      'Error rate',
      '{ status = error } | rate() by (resource.service.name)',
      0,
      16,
      12,
      8
    ),
    tempoBarPanel(
      7,
      'Host latency p95',
      '{ resource.service.name != "" } | quantile_over_time(duration, .95) by (resource.service.name)',
      12,
      16,
      12,
      8
    ),
    lokiTimeseriesPanel(
      8,
      'Cloud Agent errors',
      'sum(count_over_time({service_name="cursor"} | cursor_run_status = "ERROR" [$__interval]))',
      0,
      24,
      24,
      8
    ),
    promPanel(5, 'Weekly token spend', 'sum(increase(claude_code_token_usage[7d]))', 0, 32, 24, 8)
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

function tempoPiePanel(
  id: number,
  title: string,
  expr: string,
  x: number,
  y: number,
  w: number,
  h: number
): PanelSpec {
  return { ...tempoBarPanel(id, title, expr, x, y, w, h), type: 'piechart' };
}

function tempoStatPanel(
  id: number,
  title: string,
  expr: string,
  x: number,
  y: number,
  w: number,
  h: number
): PanelSpec {
  return { ...tempoMetricsPanel(id, title, expr, x, y, w, h), type: 'stat' };
}

function tempoBarPanel(
  id: number,
  title: string,
  expr: string,
  x: number,
  y: number,
  w: number,
  h: number
): PanelSpec {
  return { ...tempoMetricsPanel(id, title, expr, x, y, w, h), type: 'barchart' };
}

function tempoMetricsPanel(
  id: number,
  title: string,
  expr: string,
  x: number,
  y: number,
  w: number,
  h: number
): PanelSpec {
  return {
    ...tempoPanel(id, title, expr, x, y, w, h),
    type: 'timeseries'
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

function lokiBarPanel(
  id: number,
  title: string,
  expr: string,
  x: number,
  y: number,
  w: number,
  h: number
): PanelSpec {
  return { ...lokiPanel(id, title, expr, x, y, w, h), type: 'barchart' };
}

function lokiPiePanel(
  id: number,
  title: string,
  expr: string,
  x: number,
  y: number,
  w: number,
  h: number
): PanelSpec {
  return { ...lokiPanel(id, title, expr, x, y, w, h), type: 'piechart' };
}

function lokiStatPanel(
  id: number,
  title: string,
  expr: string,
  x: number,
  y: number,
  w: number,
  h: number
): PanelSpec {
  return { ...lokiPanel(id, title, expr, x, y, w, h), type: 'stat' };
}

function lokiTimeseriesPanel(
  id: number,
  title: string,
  expr: string,
  x: number,
  y: number,
  w: number,
  h: number
): PanelSpec {
  return { ...lokiPanel(id, title, expr, x, y, w, h), type: 'timeseries' };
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
    targets: [target],
    ...panelOptions(panel.type)
  };
}

function panelOptions(type: PanelSpec['type']): Record<string, unknown> {
  switch (type) {
    case 'stat':
      return {
        options: {
          reduceOptions: { calcs: ['lastNotNull'], fields: '', values: false },
          colorMode: 'value',
          graphMode: 'area',
          textMode: 'auto'
        }
      };
    case 'piechart':
      return {
        options: {
          pieType: 'donut',
          displayLabels: ['name', 'percent'],
          legend: { displayMode: 'list', placement: 'right', values: ['value', 'percent'] },
          reduceOptions: { calcs: ['lastNotNull'], fields: '', values: false }
        }
      };
    case 'barchart':
      return {
        options: {
          orientation: 'horizontal',
          showValue: 'always',
          stacking: 'none',
          legend: { displayMode: 'list', placement: 'bottom' },
          reduceOptions: { calcs: ['lastNotNull'], fields: '', values: false }
        }
      };
    case 'timeseries':
      return {
        options: {
          legend: { displayMode: 'list', placement: 'bottom', calcs: [] },
          tooltip: { mode: 'multi' }
        },
        fieldConfig: { defaults: { custom: { fillOpacity: 12, lineWidth: 2 } }, overrides: [] }
      };
    case 'table':
    case 'logs':
      return {};
    default: {
      const exhaustive: never = type;
      return exhaustive;
    }
  }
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
        tableType: panel.expr.includes('|') ? 'spans' : 'traces',
        metricsQueryType: panel.expr.includes('|')
          ? panel.type === 'barchart' || panel.type === 'piechart' || panel.type === 'stat'
            ? 'instant'
            : 'range'
          : undefined,
        refId: 'A',
        limit: 20
      };
    case 'loki':
      return {
        datasource,
        expr: panel.expr,
        refId: 'A',
        queryType:
          panel.type === 'stat' || panel.type === 'piechart' || panel.type === 'barchart'
            ? 'instant'
            : 'range'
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

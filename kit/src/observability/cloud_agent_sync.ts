import fs from 'node:fs';
import path from 'node:path';
import {
  buildGrafanaOtlpAuthHeader,
  type GrafanaOtlpConfig
} from './grafana_otlp_probe.js';

const TERMINAL_STATUSES = new Set(['FINISHED', 'ERROR', 'CANCELLED', 'EXPIRED']);
const DEFAULT_CURSOR_API_BASE = 'https://api.cursor.com';

export interface CloudAgentSyncResult {
  ok: true;
  exported: number;
  skipped: number;
}

export interface CloudAgentSyncError {
  ok: false;
  reason: string;
}

interface CursorAgentListItem {
  id: string;
}

interface CursorRunListItem {
  id: string;
  status: string;
}

interface CursorRunUsage {
  id: string;
  usageUuid: string;
  inputTokens: number;
  outputTokens: number;
  cacheWriteTokens: number;
  cacheReadTokens: number;
  totalTokens: number;
}

export function resolveCursorApiKey(env: NodeJS.ProcessEnv): string {
  return (
    env.CURSOR_OTEL_API_TOKEN ??
    env.CURSOR_API_KEY ??
    env.CURSOR_TOKEN ??
    ''
  ).trim();
}

export function resolveCursorApiBaseUrl(env: NodeJS.ProcessEnv): string {
  const override = env.CURSOR_API_BASE_URL?.trim() ?? '';
  return (override || DEFAULT_CURSOR_API_BASE).replace(/\/$/, '');
}

export async function syncCloudAgentRuns(input: {
  cursorKey: string;
  cursorBaseUrl: string;
  ingest: GrafanaOtlpConfig;
  ledgerPath: string;
  fetchImpl?: typeof fetch;
}): Promise<CloudAgentSyncResult | CloudAgentSyncError> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const exportedIds = loadExportedRunIds(input.ledgerPath);
  let exported = 0;
  let skipped = 0;

  const agents = await listCursorAgents(input.cursorBaseUrl, input.cursorKey, fetchImpl);
  if (!agents.ok) return agents;

  for (const agent of agents.items) {
    const runs = await listCursorRuns(input.cursorBaseUrl, input.cursorKey, agent.id, fetchImpl);
    if (!runs.ok) return runs;
    const usage = await listCursorUsage(input.cursorBaseUrl, input.cursorKey, agent.id, fetchImpl);
    if (!usage.ok) return usage;
    const usageByRun = new Map(usage.items.map((item) => [item.id, item]));

    for (const run of runs.items) {
      if (!TERMINAL_STATUSES.has(run.status)) {
        skipped += 1;
        continue;
      }
      const recorded = usageByRun.get(run.id);
      if (!recorded) {
        skipped += 1;
        continue;
      }
      if (exportedIds.has(run.id)) {
        skipped += 1;
        continue;
      }
      const posted = await postCloudAgentLog({
        ingest: input.ingest,
        agentId: agent.id,
        runId: run.id,
        status: run.status,
        usage: recorded,
        fetchImpl
      });
      if (!posted.ok) return posted;
      exportedIds.add(run.id);
      saveExportedRunIds(input.ledgerPath, exportedIds);
      exported += 1;
    }
  }

  return { ok: true, exported, skipped };
}

async function listCursorAgents(
  baseUrl: string,
  cursorKey: string,
  fetchImpl: typeof fetch
): Promise<{ ok: true; items: CursorAgentListItem[] } | CloudAgentSyncError> {
  const items: CursorAgentListItem[] = [];
  let cursor: string | undefined;
  do {
    const query = new URLSearchParams({ limit: '100' });
    if (cursor) query.set('cursor', cursor);
    const page = await cursorJson(baseUrl, `/v1/agents?${query}`, cursorKey, fetchImpl);
    if (!page.ok) return page;
    if (!isRecord(page.body) || !Array.isArray(page.body.items)) {
      return { ok: false, reason: 'Cursor agents list was not a page of items.' };
    }
    for (const item of page.body.items) {
      if (isRecord(item) && typeof item.id === 'string' && item.id.trim()) {
        items.push({ id: item.id });
      }
    }
    cursor = typeof page.body.nextCursor === 'string' ? page.body.nextCursor : undefined;
  } while (cursor);
  return { ok: true, items };
}

async function listCursorRuns(
  baseUrl: string,
  cursorKey: string,
  agentId: string,
  fetchImpl: typeof fetch
): Promise<{ ok: true; items: CursorRunListItem[] } | CloudAgentSyncError> {
  const items: CursorRunListItem[] = [];
  let cursor: string | undefined;
  do {
    const query = new URLSearchParams({ limit: '100' });
    if (cursor) query.set('cursor', cursor);
    const page = await cursorJson(
      baseUrl,
      `/v1/agents/${encodeURIComponent(agentId)}/runs?${query}`,
      cursorKey,
      fetchImpl
    );
    if (!page.ok) return page;
    if (!isRecord(page.body) || !Array.isArray(page.body.items)) {
      return { ok: false, reason: 'Cursor runs list was not a page of items.' };
    }
    for (const item of page.body.items) {
      if (
        isRecord(item) &&
        typeof item.id === 'string' &&
        item.id.trim() &&
        typeof item.status === 'string'
      ) {
        items.push({ id: item.id, status: item.status });
      }
    }
    cursor = typeof page.body.nextCursor === 'string' ? page.body.nextCursor : undefined;
  } while (cursor);
  return { ok: true, items };
}

async function listCursorUsage(
  baseUrl: string,
  cursorKey: string,
  agentId: string,
  fetchImpl: typeof fetch
): Promise<{ ok: true; items: CursorRunUsage[] } | CloudAgentSyncError> {
  const page = await cursorJson(
    baseUrl,
    `/v1/agents/${encodeURIComponent(agentId)}/usage`,
    cursorKey,
    fetchImpl
  );
  if (!page.ok) return page;
  if (!isRecord(page.body) || !Array.isArray(page.body.runs)) {
    return { ok: false, reason: 'Cursor usage response was missing runs.' };
  }
  const items: CursorRunUsage[] = [];
  for (const item of page.body.runs) {
    if (!isRecord(item) || typeof item.id !== 'string' || !item.id.trim()) continue;
    if (typeof item.usageUuid !== 'string' || !item.usageUuid.trim()) continue;
    const usage = isRecord(item.usage) ? item.usage : {};
    items.push({
      id: item.id,
      usageUuid: item.usageUuid,
      inputTokens: numberField(usage.inputTokens),
      outputTokens: numberField(usage.outputTokens),
      cacheWriteTokens: numberField(usage.cacheWriteTokens),
      cacheReadTokens: numberField(usage.cacheReadTokens),
      totalTokens: numberField(usage.totalTokens)
    });
  }
  return { ok: true, items };
}

async function cursorJson(
  baseUrl: string,
  pathAndQuery: string,
  cursorKey: string,
  fetchImpl: typeof fetch
): Promise<{ ok: true; body: unknown } | CloudAgentSyncError> {
  let response: Response;
  try {
    response = await fetchImpl(`${baseUrl}${pathAndQuery}`, {
      headers: {
        Authorization: `Basic ${Buffer.from(`${cursorKey}:`, 'utf8').toString('base64')}`,
        Accept: 'application/json'
      }
    });
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : 'network error';
    return { ok: false, reason: `Cursor request failed: ${reason}` };
  }
  if (!response.ok) {
    const route = pathAndQuery.split('?')[0];
    return { ok: false, reason: `Cursor ${route} failed with HTTP ${response.status}.` };
  }
  return { ok: true, body: await response.json() };
}

async function postCloudAgentLog(input: {
  ingest: GrafanaOtlpConfig;
  agentId: string;
  runId: string;
  status: string;
  usage: CursorRunUsage;
  fetchImpl: typeof fetch;
}): Promise<{ ok: true } | CloudAgentSyncError> {
  const url = logsUrl(input.ingest.endpoint);
  const body = JSON.stringify(buildCloudAgentLogPayload(input));
  let response: Response;
  try {
    response = await input.fetchImpl(url, {
      method: 'POST',
      headers: {
        Authorization: buildGrafanaOtlpAuthHeader(input.ingest.instanceId, input.ingest.token),
        'Content-Type': 'application/json'
      },
      body
    });
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : 'network error';
    return { ok: false, reason: `Grafana log export failed: ${reason}` };
  }
  if (!response.ok) {
    return { ok: false, reason: `Grafana log export failed with HTTP ${response.status}.` };
  }
  return { ok: true };
}

function buildCloudAgentLogPayload(input: {
  agentId: string;
  runId: string;
  status: string;
  usage: CursorRunUsage;
}): Record<string, unknown> {
  const now = `${BigInt(Date.now()) * 1_000_000n}`;
  const line = [
    `cursor.surface=cloud_agent`,
    `cursor.conversation.id=${input.agentId}`,
    `cursor.run.id=${input.runId}`,
    `cursor.run.status=${input.status}`,
    `gen_ai.usage.input_tokens=${input.usage.inputTokens}`,
    `gen_ai.usage.output_tokens=${input.usage.outputTokens}`,
    `cursor.usage.cache_write_tokens=${input.usage.cacheWriteTokens}`,
    `cursor.usage.cache_read_tokens=${input.usage.cacheReadTokens}`,
    `cursor.usage.total_tokens=${input.usage.totalTokens}`
  ].join(' ');
  return {
    resourceLogs: [
      {
        resource: {
          attributes: [stringAttr('service.name', 'cursor')]
        },
        scopeLogs: [
          {
            scope: { name: 'waykit.otel.sync' },
            logRecords: [
              {
                timeUnixNano: now,
                severityText: 'INFO',
                body: { stringValue: line },
                attributes: [
                  stringAttr('cursor.surface', 'cloud_agent'),
                  stringAttr('cursor.conversation.id', input.agentId),
                  stringAttr('cursor.run.id', input.runId),
                  stringAttr('cursor.run.status', input.status),
                  intAttr('gen_ai.usage.input_tokens', input.usage.inputTokens),
                  intAttr('gen_ai.usage.output_tokens', input.usage.outputTokens),
                  intAttr('cursor.usage.total_tokens', input.usage.totalTokens)
                ]
              }
            ]
          }
        ]
      }
    ]
  };
}

function logsUrl(endpoint: string): string {
  if (endpoint.endsWith('/v1/logs')) return endpoint;
  return `${endpoint}/v1/logs`;
}

function stringAttr(key: string, value: string): { key: string; value: { stringValue: string } } {
  return { key, value: { stringValue: value } };
}

function intAttr(key: string, value: number): { key: string; value: { intValue: string } } {
  return { key, value: { intValue: String(value) } };
}

function loadExportedRunIds(ledgerPath: string): Set<string> {
  if (!fs.existsSync(ledgerPath)) return new Set();
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    if (!isRecord(parsed) || !Array.isArray(parsed.exportedRunIds)) return new Set();
    return new Set(parsed.exportedRunIds.filter((id): id is string => typeof id === 'string'));
  } catch {
    return new Set();
  }
}

function saveExportedRunIds(ledgerPath: string, ids: Set<string>): void {
  fs.mkdirSync(path.dirname(ledgerPath), { recursive: true, mode: 0o700 });
  fs.writeFileSync(
    ledgerPath,
    `${JSON.stringify({ exportedRunIds: [...ids].sort() }, null, 2)}\n`,
    { encoding: 'utf8', mode: 0o600 }
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function numberField(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

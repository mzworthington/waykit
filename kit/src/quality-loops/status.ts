import fs from 'node:fs';
import path from 'node:path';
import pc from 'picocolors';
import { parse as parseYaml } from 'yaml';
import type { QualityLoopCatalog } from './catalog.js';
import { loadLoopsDsl, loopsDslPresent, LOOPS_DSL_REL, type LoopsDslLoop } from './dsl.js';
import { type LiveWorkflow } from './sync.js';
import { cliOutcomeShouldColor, printCliOutcome, type CliOutcome } from '../cli/outcome.js';

export const LOOPS_PACK_REL = LOOPS_DSL_REL;
export const LOOPS_OVERLAY_REL = '.waykit/loops-state.yaml';

export type LoopsOverlay = {
  project: string | undefined;
  automations: Map<string, string>;
};

export type LoopsRowState = 'missing' | 'unrecorded' | 'recorded' | 'drift';

export type LoopsStatusRow = {
  id: string;
  name: string;
  trigger: string;
  cron: string | undefined;
  maxItemsPerRun: number;
  mcp: readonly string[];
  opensPr: boolean;
  recordedId: string | undefined;
  liveId: string | undefined;
  state: LoopsRowState;
  scope: 'shared' | 'repo';
};

export type LoopsStatusReport = {
  outcome: CliOutcome;
  packPresent: boolean;
  summary: string;
  mcpHint: string;
  automationsUrl: string;
  agentsUrl: string;
  mcp: readonly string[];
  spendingUrl: string;
  rows: LoopsStatusRow[];
};

const WEEKDAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'] as const;

export function humanizeLoopCron(cron: string): string {
  const parts = cron.trim().split(/\s+/);
  if (parts.length !== 5) return cron;
  const minute = parts[0];
  const hour = parts[1];
  const dayOfMonth = parts[2];
  const month = parts[3];
  const dayOfWeek = parts[4];
  if (
    minute === undefined ||
    hour === undefined ||
    dayOfMonth !== '*' ||
    month !== '*' ||
    dayOfWeek === undefined ||
    !/^\d{1,2}$/.test(minute) ||
    !/^\d{1,2}$/.test(hour)
  ) {
    return cron;
  }
  const clock = `${hour.padStart(2, '0')}:${minute.padStart(2, '0')} UTC`;
  if (dayOfWeek === '*') {
    return `Daily ${clock}`;
  }
  if (!/^[0-6]$/.test(dayOfWeek)) {
    return cron;
  }
  const weekday = WEEKDAYS[Number(dayOfWeek)];
  if (weekday === undefined) return cron;
  return `${weekday} ${clock}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function parseLoopsOverlay(raw: string): LoopsOverlay {
  const parsed = parseYaml(raw);
  if (!isRecord(parsed)) {
    throw new Error('waykit-loops overlay must be a mapping');
  }
  const automations = new Map<string, string>();
  if (parsed.automations !== undefined) {
    if (!isRecord(parsed.automations)) {
      throw new Error('waykit-loops overlay automations must be a mapping');
    }
    for (const [id, value] of Object.entries(parsed.automations)) {
      if (typeof value !== 'string') continue;
      const trimmed = value.trim();
      if (trimmed === '') continue;
      automations.set(id, trimmed);
    }
  }
  return {
    project: typeof parsed.project === 'string' && parsed.project.trim() !== '' ? parsed.project : undefined,
    automations
  };
}

export function readLoopsOverlay(targetDir: string): LoopsOverlay {
  const filePath = path.join(targetDir, LOOPS_OVERLAY_REL);
  if (!fs.existsSync(filePath)) {
    return { project: undefined, automations: new Map() };
  }
  return parseLoopsOverlay(fs.readFileSync(filePath, 'utf8'));
}

export function packPresent(targetDir: string): boolean {
  return loopsDslPresent(targetDir);
}

function triggerKindLabel(kind: LoopsDslLoop['trigger']['kind']): string {
  switch (kind) {
    case 'schedule':
      return 'Schedule';
    case 'git_ci_completed':
      return 'GitHub CI completed';
    case 'git_pull_request':
      return 'GitHub pull request opened';
    case 'webhook':
      return 'Webhook';
    default: {
      const exhaustive: never = kind;
      throw new Error(`unsupported trigger: ${String(exhaustive)}`);
    }
  }
}

function triggerLabel(loop: LoopsDslLoop): string {
  return loop.triggers.map((trigger) => triggerKindLabel(trigger.kind)).join(' · ');
}

function rowState(recordedId: string | undefined, liveId: string | undefined, liveKnown: boolean): LoopsRowState {
  if (liveKnown) {
    if (!liveId) return 'missing';
    if (!recordedId) return 'unrecorded';
    if (recordedId !== liveId) return 'drift';
    return 'recorded';
  }
  return recordedId ? 'recorded' : 'missing';
}

export function reportLoopsStatus(opts: {
  catalog: QualityLoopCatalog;
  targetDir: string;
  live?: readonly LiveWorkflow[];
  repoName?: string;
}): LoopsStatusReport {
  const overlay = readLoopsOverlay(opts.targetDir);
  const present = packPresent(opts.targetDir);
  const liveKnown = opts.live !== undefined;
  const liveByName = new Map((opts.live ?? []).map((item) => [item.logicalName, item.id]));
  const dsl = present ? loadLoopsDsl(opts.targetDir) : undefined;
  const loops = dsl?.loops ?? [];
  const rows: LoopsStatusRow[] = loops.map((item) => {
    const recordedId = overlay.automations.get(item.id);
    const liveId = liveKnown ? (liveByName.get(item.id) ?? liveByName.get(`${item.id}-${path.basename(opts.targetDir)}`)) : undefined;
    return {
      id: item.id,
      name: item.name,
      trigger: triggerLabel(item),
      cron: item.triggers.find((trigger) => trigger.kind === 'schedule')?.cron,
      maxItemsPerRun: item.maxItemsPerRun,
      mcp: item.tools,
      opensPr: item.opensPr,
      recordedId: recordedId ?? liveId,
      liveId,
      state: rowState(recordedId ?? liveId, liveId, liveKnown),
      scope: item.scope === 'fleet' ? 'shared' : 'repo'
    };
  });
  const missingIds = rows.filter((row) => row.state !== 'recorded').length;
  const spending = opts.catalog.dashboard.spending ?? 'https://cursor.com/dashboard?tab=spending';
  const mcpHint = [
    `Connect ${opts.catalog.dashboard.mcp.join(', ')} on ${opts.catalog.dashboard.agents}.`,
    `wk mcp --install rewrites local host files only; it does not wake Cloud Agent sessions.`,
    `Create or inspect Automations at ${opts.catalog.dashboard.automations}.`,
    `Cursor has no per-Automation token cap; set a monthly Cloud Agent spend limit at ${spending}.`
  ].join(' ');
  const shared = {
    mcpHint,
    automationsUrl: opts.catalog.dashboard.automations,
    agentsUrl: opts.catalog.dashboard.agents,
    mcp: opts.catalog.dashboard.mcp,
    spendingUrl: spending,
    rows
  };

  if (!present) {
    return {
      outcome: 'fail',
      packPresent: false,
      summary: `missing ${LOOPS_DSL_REL}`,
      ...shared
    };
  }
  if (missingIds > 0) {
    const unrecorded = rows.filter((row) => row.state === 'unrecorded' || row.state === 'drift').length;
    return {
      outcome: 'warn',
      packPresent: true,
      summary:
        unrecorded > 0
          ? `${unrecorded} live Automation(s) are not recorded; run wk loops sync`
          : `${missingIds} Automation(s) have no recorded UUID; paste them into ${LOOPS_OVERLAY_REL}`,
      ...shared
    };
  }
  return {
    outcome: 'ok',
    packPresent: true,
    summary: `${rows.length} quality-loop automations recorded`,
    ...shared
  };
}

function cadenceLine(row: LoopsStatusRow): string {
  if (row.cron) {
    const human = humanizeLoopCron(row.cron);
    return human === row.cron ? `cron ${row.cron}` : `${human} · cron ${row.cron}`;
  }
  return `${row.trigger} · at most ${row.maxItemsPerRun} item`;
}

function statusLabel(state: LoopsRowState): string {
  switch (state) {
    case 'recorded':
    case 'missing':
    case 'unrecorded':
    case 'drift':
      return state;
    default: {
      const exhaustive: never = state;
      return exhaustive;
    }
  }
}

function printLoopRow(
  row: LoopsStatusRow,
  idWidth: number,
  log: (msg: string) => void,
  color: boolean
): void {
  const status = statusLabel(row.state).padEnd(11);
  const painted = color ? (row.state === 'recorded' ? pc.green(status) : pc.yellow(status)) : status;
  const pr = row.opensPr ? 'draft PR' : 'no PR';
  const detail = `${cadenceLine(row)} · ${row.mcp.join(', ')} · ${pr}`;
  log(`  ${painted}  ${row.id.padEnd(idWidth)}  ${row.name}`);
  log(`            ${color ? pc.dim(detail) : detail}`);
  const shownId = row.recordedId ?? row.liveId;
  if (shownId) {
    log(`            ${color ? pc.dim(shownId) : shownId}`);
  }
}

function printNextSteps(report: LoopsStatusReport, log: (msg: string) => void): void {
  if (!report.packPresent) {
    log('next:');
    log('  wk loops setup --write');
    log('');
  } else {
    log('Next');
    const missing = report.rows.filter((row) => row.state === 'missing').length;
    const stale = report.rows.filter((row) => row.state === 'unrecorded' || row.state === 'drift').length;
    if (stale > 0) {
      log('  wk loops sync');
    }
    if (missing > 0) {
      log('  wk loops apply');
    } else if (stale === 0) {
      log(`  Inspect Automations at ${report.automationsUrl}`);
    }
  }
  log(`  Connect dashboard MCP at ${report.agentsUrl}`);
  log(`    ${report.mcp.join(', ')}`);
  log('  wk mcp --install rewrites local host files only; it does not wake Cloud Agent sessions.');
  log('  Set a monthly Cloud Agent spend limit');
  log(`    ${report.spendingUrl}`);
  log('  Cursor has no per-Automation token cap.');
}

export function printLoopsStatus(
  report: LoopsStatusReport,
  log: (msg: string) => void = console.log,
  error: (msg: string) => void = console.error
): void {
  const recorded = report.rows.filter((row) => row.state === 'recorded').length;
  const color = cliOutcomeShouldColor();
  log('Quality-loop Automations');
  if (!report.packPresent) {
    log(`This project is missing ${LOOPS_DSL_REL}.`);
    log('Write the loop DSL, then run wk loops apply.');
    printNextSteps(report, log);
    printCliOutcome(report.outcome, 'loops', report.summary, { log, error });
    return;
  }
  log(`${recorded} of ${report.rows.length} recorded`);
  const sharedRows = report.rows.filter((row) => row.scope === 'shared');
  const repoRows = report.rows.filter((row) => row.scope === 'repo');
  const sharedRecorded = sharedRows.filter((row) => row.state === 'recorded').length;
  const repoRecorded = repoRows.filter((row) => row.state === 'recorded').length;
  log(`${sharedRecorded} of ${sharedRows.length} shared recorded`);
  log(`${repoRecorded} of ${repoRows.length} repo recorded`);
  const idWidth = report.rows.reduce((width, row) => Math.max(width, row.id.length), 0);
  for (const row of report.rows) {
    printLoopRow(row, idWidth, log, color);
  }
  printNextSteps(report, log);
  printCliOutcome(report.outcome, 'loops', report.summary, { log, error });
}

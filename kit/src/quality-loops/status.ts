import fs from 'node:fs';
import path from 'node:path';
import pc from 'picocolors';
import { parse as parseYaml } from 'yaml';
import type { QualityLoopCatalog } from './catalog.js';
import { cliOutcomeShouldColor, printCliOutcome, type CliOutcome } from '../cli/outcome.js';

export const LOOPS_PACK_REL = '.cursor/waykit-loops';
export const LOOPS_OVERLAY_REL = `${LOOPS_PACK_REL}/overlay.yaml`;

export type LoopsOverlay = {
  project: string | undefined;
  automations: Map<string, string>;
};

export type LoopsStatusRow = {
  id: string;
  name: string;
  trigger: string;
  cron: string | undefined;
  maxItemsPerRun: number;
  mcp: readonly string[];
  opensPr: boolean;
  recordedId: string | undefined;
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
    !/^\d{1,2}$/.test(hour) ||
    !/^[0-6]$/.test(dayOfWeek)
  ) {
    return cron;
  }
  const weekday = WEEKDAYS[Number(dayOfWeek)];
  if (weekday === undefined) return cron;
  return `${weekday} ${hour.padStart(2, '0')}:${minute.padStart(2, '0')} UTC`;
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
  return fs.existsSync(path.join(targetDir, LOOPS_PACK_REL));
}

export function reportLoopsStatus(opts: {
  catalog: QualityLoopCatalog;
  targetDir: string;
}): LoopsStatusReport {
  const overlay = readLoopsOverlay(opts.targetDir);
  const present = packPresent(opts.targetDir);
  const rows: LoopsStatusRow[] = opts.catalog.automations.map((item) => ({
    id: item.id,
    name: item.name,
    trigger: item.trigger,
    cron: item.cron,
    maxItemsPerRun: item.maxItemsPerRun,
    mcp: item.mcp,
    opensPr: item.opensPr,
    recordedId: overlay.automations.get(item.id)
  }));
  const missingIds = rows.filter((row) => !row.recordedId).length;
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
      summary: `missing ${LOOPS_PACK_REL} pack`,
      ...shared
    };
  }
  if (missingIds > 0) {
    return {
      outcome: 'warn',
      packPresent: true,
      summary: `${missingIds} Automation(s) have no recorded UUID; paste them into ${LOOPS_OVERLAY_REL}`,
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

function printLoopRow(
  row: LoopsStatusRow,
  idWidth: number,
  log: (msg: string) => void,
  color: boolean
): void {
  const recorded = Boolean(row.recordedId);
  const status = (recorded ? 'recorded' : 'missing').padEnd(8);
  const painted = color ? (recorded ? pc.green(status) : pc.yellow(status)) : status;
  const pr = row.opensPr ? 'draft PR' : 'no PR';
  const detail = `${cadenceLine(row)} · ${row.mcp.join(', ')} · ${pr}`;
  log(`  ${painted}  ${row.id.padEnd(idWidth)}  ${row.name}`);
  log(`            ${color ? pc.dim(detail) : detail}`);
  if (row.recordedId) {
    log(`            ${color ? pc.dim(row.recordedId) : row.recordedId}`);
  }
}

function printNextSteps(report: LoopsStatusReport, log: (msg: string) => void): void {
  if (!report.packPresent) {
    log('next:');
    log('  wk loops setup --write');
    log('');
  } else {
    log('Next');
    const missing = report.rows.filter((row) => !row.recordedId).length;
    if (missing > 0) {
      log(`  Create each Automation at ${report.automationsUrl}`);
      log(`  Paste prompts from ${LOOPS_PACK_REL}/AUTOMATE.md`);
      log(`  Record each UUID in ${LOOPS_OVERLAY_REL}`);
    } else {
      log(`  Inspect Automations at ${report.automationsUrl}`);
    }
  }
  log(`  Connect dashboard MCP at ${report.agentsUrl}`);
  log(`    ${report.mcp.join(', ')}`);
  log('  wk mcp --install rewrites local host files only; it does not wake Cloud Agent sessions.');
  log('  Set a monthly Cloud Agent spend limit');
  log(`    ${report.spendingUrl}`);
  log('  Cursor has no per-Automation token cap.');
  log('  Skip the optional Cursor + Pulumi path; it is off by default.');
}

export function printLoopsStatus(
  report: LoopsStatusReport,
  log: (msg: string) => void = console.log,
  error: (msg: string) => void = console.error
): void {
  const recorded = report.rows.filter((row) => row.recordedId).length;
  const color = cliOutcomeShouldColor();
  log('Quality-loop Automations');
  if (!report.packPresent) {
    log(`This project is missing ${LOOPS_PACK_REL}.`);
    log('Write the pack, then open AUTOMATE.md (or Cursor /automate) to create each Automation.');
    printNextSteps(report, log);
    printCliOutcome(report.outcome, 'loops', report.summary, { log, error });
    return;
  }
  log(`${recorded} of ${report.rows.length} recorded`);
  const idWidth = report.rows.reduce((width, row) => Math.max(width, row.id.length), 0);
  for (const row of report.rows) {
    printLoopRow(row, idWidth, log, color);
  }
  printNextSteps(report, log);
  printCliOutcome(report.outcome, 'loops', report.summary, { log, error });
}

import path from 'node:path';
import { printCliOutcome, type CliOutcome } from '../cli/outcome.js';
import { originNameWithOwner } from '../doctor/fs.js';
import { applyCursorLoops } from './apply.js';
import { loadQualityLoopCatalog } from './catalog.js';
import { loadLoopsDsl, loopsDslPresent } from './dsl.js';
import { planCursorAutomationsFromDsl } from './cursorFleet.js';
import { initCursorPulumiStack } from './pulumiInit.js';
import { setupQualityLoops } from './setup.js';
import { printLoopsStatus, reportLoopsStatus, type LoopsStatusReport } from './status.js';
import { readLiveWorkflows, syncLoopsOverlay } from './sync.js';

export type LoopsAction = 'status' | 'setup' | 'sync' | 'apply' | 'preview' | 'pulumi-init';

export type LoopsRunResult = {
  outcome: CliOutcome;
  report: LoopsStatusReport;
  written: string[];
  preview: string | undefined;
};

export function resolveLoopsRepo(targetDir: string): string {
  return originNameWithOwner(targetDir) ?? path.basename(path.resolve(targetDir));
}

export function runLoops(opts: {
  action: LoopsAction;
  targetDir: string;
  write: boolean;
  kitRepoDir: string;
  repo?: string;
}): LoopsRunResult {
  const catalog = loadQualityLoopCatalog(opts.kitRepoDir);
  const repo = opts.repo ?? resolveLoopsRepo(opts.targetDir);
  const live = readLiveWorkflows(opts.targetDir, opts.kitRepoDir);
  const statusOpts = { catalog, targetDir: opts.targetDir, live, repoName: repo };
  switch (opts.action) {
    case 'setup': {
      const setup = setupQualityLoops({
        catalog,
        kitRoot: opts.kitRepoDir,
        targetDir: opts.targetDir,
        write: opts.write,
        repo
      });
      const report = reportLoopsStatus(statusOpts);
      return {
        outcome: opts.write ? (setup.written.length > 0 ? 'ok' : report.outcome) : 'warn',
        report,
        written: setup.written,
        preview: setup.preview
      };
    }
    case 'pulumi-init': {
      if (!loopsDslPresent(opts.targetDir)) {
        const setup = setupQualityLoops({
          catalog,
          kitRoot: opts.kitRepoDir,
          targetDir: opts.targetDir,
          write: true,
          repo
        });
        const init = initCursorPulumiStack({ targetDir: opts.targetDir, repo });
        const report = reportLoopsStatus(statusOpts);
        return {
          outcome: 'ok',
          report,
          written: [...setup.written, ...init.written],
          preview: undefined
        };
      }
      const dsl = loadLoopsDsl(opts.targetDir);
      const init = initCursorPulumiStack({ targetDir: opts.targetDir, repo: dsl.repo });
      const report = reportLoopsStatus(statusOpts);
      return {
        outcome: init.written.length > 0 ? 'ok' : report.outcome,
        report,
        written: init.written,
        preview: undefined
      };
    }
    case 'preview':
    case 'apply': {
      if (opts.action === 'preview' && loopsDslPresent(opts.targetDir)) {
        const dsl = loadLoopsDsl(opts.targetDir);
        const plan = planCursorAutomationsFromDsl(dsl, catalog, opts.kitRepoDir);
        const applied = applyCursorLoops({
          targetDir: opts.targetDir,
          kitRepoDir: opts.kitRepoDir,
          preview: true
        });
        const report = reportLoopsStatus({
          catalog,
          targetDir: opts.targetDir,
          live: readLiveWorkflows(opts.targetDir, opts.kitRepoDir),
          repoName: repo
        });
        return {
          outcome: applied.ok ? 'ok' : 'fail',
          report,
          written: [],
          preview: `${plan.map((item) => `${item.id} ${item.model}`).join('\n')}\n${applied.detail}`
        };
      }
      const applied = applyCursorLoops({
        targetDir: opts.targetDir,
        kitRepoDir: opts.kitRepoDir,
        preview: opts.action === 'preview'
      });
      const report = reportLoopsStatus({
        catalog,
        targetDir: opts.targetDir,
        live: readLiveWorkflows(opts.targetDir, opts.kitRepoDir),
        repoName: repo
      });
      return {
        outcome: applied.ok ? report.outcome : 'fail',
        report,
        written: [],
        preview: applied.detail
      };
    }
    case 'sync': {
      if (!live) {
        const report = reportLoopsStatus({ catalog, targetDir: opts.targetDir, repoName: repo });
        return {
          outcome: 'warn',
          report,
          written: [],
          preview: undefined
        };
      }
      const synced = syncLoopsOverlay({
        catalog,
        targetDir: opts.targetDir,
        repoName: repo,
        live
      });
      const report = reportLoopsStatus(statusOpts);
      return {
        outcome: synced.written ? report.outcome : 'warn',
        report,
        written: synced.written ? ['.waykit/loops-state.yaml'] : [],
        preview: undefined
      };
    }
    case 'status': {
      const report = reportLoopsStatus(statusOpts);
      return { outcome: report.outcome, report, written: [], preview: undefined };
    }
    default: {
      const exhaustive: never = opts.action;
      throw new Error(`unsupported loops action: ${String(exhaustive)}`);
    }
  }
}

export function printLoopsResult(result: LoopsRunResult, action: LoopsAction, write: boolean): void {
  if ((action === 'setup' || action === 'preview' || action === 'apply') && result.preview) {
    console.log(result.preview);
    if (action === 'setup' && !write) {
      printCliOutcome('warn', 'loops setup', 'preview only; pass --write to fill .waykit/loops.yaml');
      return;
    }
  }
  if (result.written.length > 0) {
    console.log(`wrote: ${result.written.join(', ')}`);
  }
  printLoopsStatus(result.report);
}

export function loopsResultToFindings(result: LoopsRunResult): Array<{
  id: string;
  status: 'ok' | 'fail';
  path: string;
  detail: string;
}> {
  return result.report.rows.map((row) => ({
    id: row.id,
    status: row.state === 'recorded' ? 'ok' : 'fail',
    path: `.waykit/loops.yaml`,
    detail: row.recordedId ?? result.report.summary
  }));
}

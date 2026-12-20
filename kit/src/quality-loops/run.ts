import path from 'node:path';
import { printCliOutcome, type CliOutcome } from '../cli/outcome.js';
import { originNameWithOwner } from '../doctor/fs.js';
import { loadQualityLoopCatalog } from './catalog.js';
import { setupQualityLoops } from './setup.js';
import { printLoopsStatus, reportLoopsStatus, type LoopsStatusReport } from './status.js';
import { readLiveWorkflows, syncLoopsOverlay } from './sync.js';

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
  action: 'status' | 'setup' | 'sync';
  targetDir: string;
  write: boolean;
  kitRepoDir: string;
  repo?: string;
}): LoopsRunResult {
  const catalog = loadQualityLoopCatalog(opts.kitRepoDir);
  const repo = opts.repo ?? resolveLoopsRepo(opts.targetDir);
  const live = readLiveWorkflows(opts.kitRepoDir);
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
        written: synced.written ? ['.cursor/waykit-loops/overlay.yaml'] : [],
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

export function printLoopsResult(
  result: LoopsRunResult,
  action: 'status' | 'setup' | 'sync',
  write: boolean
): void {
  if (action === 'setup' && !write && result.preview) {
    console.log(result.preview);
    printCliOutcome('warn', 'loops setup', 'preview only; pass --write to fill .cursor/waykit-loops');
    return;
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
    path: `.cursor/waykit-loops/${row.id}.md`,
    detail: row.recordedId ?? result.report.summary
  }));
}

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { generateJobCommands } from './generate_job_commands.js';

const MINIMAL_TODAY_JOBS = `## daily | Typo, bug, or failed job

> Debug default.

1. Board it.

\`\`\`
wk debug-board <project> "<symptom>"
\`\`\`

## context | Always-on context is too fat

> Budget.

1. Measure.

\`\`\`
wk measure-context && wk check
\`\`\`
`;

/** Track temp dirs for a suite; call `cleanup()` from `afterEach`. */
export function tempTracker() {
  const dirs: string[] = [];
  return {
    dir(prefix: string): string {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
      dirs.push(root);
      return root;
    },
    cleanup(): void {
      for (const dir of dirs.splice(0)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  };
}

/** Minimal Jobs-for-today catalog with daily + context (enough to generate commands). */
export function writeMinimalTodayJobs(repoDir: string): void {
  fs.mkdirSync(path.join(repoDir, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(repoDir, 'docs', 'today-jobs.md'), MINIMAL_TODAY_JOBS, 'utf8');
}

/** Temp kit root with today-jobs.md; optionally run `wk commands generate`. */
export function tempJobsRepo(
  tracker: ReturnType<typeof tempTracker>,
  opts: { generate?: boolean; prefix?: string } = {}
): string {
  const root = tracker.dir(opts.prefix ?? 'waykit-job-cmds-');
  writeMinimalTodayJobs(root);
  if (opts.generate) generateJobCommands(root);
  return root;
}

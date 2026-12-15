import fs from 'node:fs';
import path from 'node:path';
import { listManagedMarkdownFiles } from '../shared/managed_markdown_install.js';
import { parseTodayJobsMarkdown, type TodayJob } from './suggest_job.js';

export const COMMANDS_DIR_REL = 'commands';
export const TODAY_JOBS_REL = path.join('docs', 'today-jobs.md');

/** Inner-loop host slash commands. Sourced from Jobs-for-today plus two CLI recipes. */
export const INNER_LOOP_COMMANDS = [
  {
    slug: 'wk-debug',
    jobId: 'daily',
    description: 'Board a typo, bug, or failed CI with the debug loop',
    argumentHint: '[project] [symptom]'
  },
  {
    slug: 'wk-job-suggest',
    jobId: null,
    description: 'Route a symptom to the smallest Waykit job and skill',
    argumentHint: '[symptom]'
  },
  {
    slug: 'wk-measure-context',
    jobId: 'context',
    description: 'Measure always-on bootstrap size vs the context budget',
    argumentHint: '[roots…]'
  },
  {
    slug: 'wk-launch-prompt',
    jobId: null,
    description: 'Print a host Task prompt for an allowlisted specialist',
    argumentHint: '[skill] [project]'
  }
] as const;

export type InnerLoopCommandId = (typeof INNER_LOOP_COMMANDS)[number]['slug'];

export function stripCommandFrontmatter(markdown: string): string {
  const text = String(markdown ?? '');
  if (!text.startsWith('---\n')) return text;
  const end = text.indexOf('\n---\n', 4);
  if (end === -1) return text;
  return text.slice(end + '\n---\n'.length).replace(/^\n+/, '');
}

function loadTodayJobs(repoDir: string): Map<string, TodayJob> {
  const mdPath = path.join(repoDir, TODAY_JOBS_REL);
  const jobs = parseTodayJobsMarkdown(fs.readFileSync(mdPath, 'utf8'));
  return new Map(jobs.map((job) => [job.id, job]));
}

function requireJob(jobs: Map<string, TodayJob>, jobId: string): TodayJob {
  const job = jobs.get(jobId);
  if (!job) {
    throw new Error(`Missing job id "${jobId}" in ${TODAY_JOBS_REL}`);
  }
  return job;
}

function renderFrontmatter(description: string, argumentHint?: string): string {
  const lines = ['---', `description: ${JSON.stringify(description)}`];
  if (argumentHint) lines.push(`argument-hint: ${argumentHint}`);
  lines.push('---', '');
  return lines.join('\n');
}

function renderJobBody(job: TodayJob, argumentHint: string | undefined): string {
  const skill = job.skill ? ` · skill \`${job.skill}\`` : '';
  const steps =
    job.steps.length > 0
      ? job.steps.map((step, i) => `${i + 1}. ${step}`).join('\n')
      : '1. Follow the shell recipe below.';
  const argsNote = argumentHint
    ? '\nSubstitute placeholders from `$ARGUMENTS` when the operator passed them.'
    : '';
  return [
    `# ${job.title}`,
    '',
    `Waykit job \`${job.id}\`${skill}. Source: \`docs/today-jobs.md\`.`,
    '',
    job.blurb || job.why,
    '',
    '## Steps',
    '',
    steps,
    '',
    '## Shell recipe',
    '',
    'Run:',
    '',
    '```',
    job.cmd,
    '```',
    argsNote,
    '',
    'Load the matching skill on demand. Do not paste `AGENTS.md`, philosophy, or SOP bodies into the chat.',
    ''
  ].join('\n');
}

function renderJobSuggestBody(): string {
  return [
    '# Suggest a Waykit job',
    '',
    'Classify the operator symptom with the Jobs-for-today catalog.',
    '',
    '## Steps',
    '',
    '1. If `$ARGUMENTS` is empty, ask for a one-line symptom.',
    '2. Invoke `wk job suggest` with the symptom as a **single argv** (host tool / argv array). Do not interpolate the symptom into a shell double-quoted string.',
    '3. Follow the printed `skill` and `cmd`. Prefer debug over feature when unclear.',
    '4. Open the feature lifecycle only when the suggestion is `feature`.',
    '',
    'Source: `docs/today-jobs.md`. Do not bloat always-on context.',
    ''
  ].join('\n');
}

function renderLaunchPromptBody(): string {
  return [
    '# Launch an allowlisted specialist',
    '',
    'Print a host Task prompt for a Waykit subagent. Prefer commands over inventing a second agent.',
    '',
    '## Steps',
    '',
    '1. Run `wk agents status`. If mode is skills-only, **do not** launch a host Task: load `skills/<skill>/SKILL.md` in the parent and stop.',
    '2. Parse `$ARGUMENTS` as `<skill> [project]`. Default project to the current directory basename.',
    '3. Only when status is launch mode: run `wk agents launch-prompt --skill <skill> --project <project>` (add `--linear`, `--handover`, `--next`, `--dod` when the operator named them).',
    '4. Paste the printed prompt into a host Task / subagent. Read `COMPLETE`/`BLOCKED` from the handover.',
    '',
    'Allowlist and metaphor: `docs/subagents.md`. Playbooks stay in `skills/*/SKILL.md`.',
    ''
  ].join('\n');
}

export function renderInnerLoopCommand(
  slug: InnerLoopCommandId,
  jobs: Map<string, TodayJob>
): string {
  const spec = INNER_LOOP_COMMANDS.find((entry) => entry.slug === slug);
  if (!spec) {
    throw new Error(`Unknown inner-loop command slug: ${slug}`);
  }

  let body: string;
  switch (slug) {
    case 'wk-debug':
      body = renderJobBody(requireJob(jobs, 'daily'), spec.argumentHint);
      break;
    case 'wk-measure-context':
      body = renderJobBody(requireJob(jobs, 'context'), spec.argumentHint);
      break;
    case 'wk-job-suggest':
      body = renderJobSuggestBody();
      break;
    case 'wk-launch-prompt':
      body = renderLaunchPromptBody();
      break;
    default: {
      const _exhaustive: never = slug;
      throw new Error(`Unhandled inner-loop command: ${_exhaustive}`);
    }
  }

  return `${renderFrontmatter(spec.description, spec.argumentHint)}${body}`;
}

export function expectedJobCommands(repoDir: string): Map<string, string> {
  const jobs = loadTodayJobs(repoDir);
  const out = new Map<string, string>();
  for (const entry of INNER_LOOP_COMMANDS) {
    out.set(`${entry.slug}.md`, renderInnerLoopCommand(entry.slug, jobs));
  }
  return out;
}

export function generateJobCommands(repoDir: string): string[] {
  const dir = path.join(repoDir, COMMANDS_DIR_REL);
  fs.mkdirSync(dir, { recursive: true });
  const expected = expectedJobCommands(repoDir);
  for (const [file, body] of expected) {
    fs.writeFileSync(path.join(dir, file), body);
  }
  const readme = path.join(dir, 'README.md');
  if (!fs.existsSync(readme)) {
    fs.writeFileSync(
      readme,
      [
        '# Host job commands',
        '',
        'Generated slash-command prompts for Claude Code and Cursor.',
        'Source of truth: `docs/today-jobs.md` plus fixed CLI recipes.',
        '',
        '```bash',
        'wk commands generate',
        'wk commands install',
        '```',
        '',
        'Install is user-scope (`~/.claude/commands`, `~/.cursor/commands`).',
        'Cursor copies strip YAML frontmatter. Do not paste these into `AGENTS.md`.',
        ''
      ].join('\n')
    );
  }
  return [...expected.keys()];
}

export interface JobCommandVerifyResult {
  ok: boolean;
  errors: string[];
}

export function verifyJobCommands(repoDir: string): JobCommandVerifyResult {
  const errors: string[] = [];
  let expected: Map<string, string>;
  try {
    expected = expectedJobCommands(repoDir);
  } catch (err) {
    return { ok: false, errors: [err instanceof Error ? err.message : String(err)] };
  }

  const dir = path.join(repoDir, COMMANDS_DIR_REL);
  if (!fs.existsSync(dir)) {
    return { ok: false, errors: [`Missing ${COMMANDS_DIR_REL}/ (run wk commands generate)`] };
  }

  const onDisk = listManagedMarkdownFiles(dir);
  for (const file of onDisk) {
    if (!expected.has(file)) {
      errors.push(`Unexpected command stub ${COMMANDS_DIR_REL}/${file}`);
    }
  }
  for (const [file, body] of expected) {
    const full = path.join(dir, file);
    if (!fs.existsSync(full)) {
      errors.push(`Missing ${COMMANDS_DIR_REL}/${file} (run wk commands generate)`);
      continue;
    }
    if (fs.readFileSync(full, 'utf8') !== body) {
      errors.push(`${COMMANDS_DIR_REL}/${file} is stale (run wk commands generate)`);
    }
  }

  return { ok: errors.length === 0, errors };
}

export function printJobCommandResult(result: JobCommandVerifyResult): void {
  if (!result.ok) {
    for (const msg of result.errors) {
      console.error(`ERROR: ${msg}`);
    }
    console.error('');
    console.error('Job command check FAILED. See commands/ and wk commands generate.');
    return;
  }
  console.log('OK: host job commands match the inner-loop allowlist and today-jobs catalog');
}

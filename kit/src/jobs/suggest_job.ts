export type JobSuggestion = {
  jobId: string;
  skill: string;
  cmd: string;
  reason: string;
};

type Rule = {
  jobId: string;
  skill: string;
  cmd: string;
  reason: string;
  pattern: RegExp;
};

/** Prefer the smallest honest loop. Debug wins over feature when both could match. */
const RULES: readonly Rule[] = [
  {
    jobId: 'daily',
    skill: 'agent-debug',
    cmd: 'wk debug-board <project> "<symptom>"',
    reason: 'Bug, typo, or CI failure → debug, not grill → spec',
    pattern:
      /\b(failing\s+ci|ci\s+(build\s+)?fail|failed\s+(ci|build|job)|typo|bug|broken|rca|live\s+symptom|red\s+(build|ci)|ci\s+build\s+failed)\b/i
  },
  {
    jobId: 'wrong-tool',
    skill: 'agent-tdd',
    cmd: 'wk eval run --suite evals/edd/demo.yaml --model scripted',
    reason: 'Wrong tool or invented args → EDD case',
    pattern: /\b(wrong\s+(mcp\s+)?tool|made-?up\s+args|hallucinat(e|ed)\s+(flag|arg|param))\b/i
  },
  {
    jobId: 'ci-gate',
    skill: 'agent-tdd',
    cmd: 'wk eval ci --suite evals/edd/demo.yaml --threshold-routing 95 --out out/reports',
    reason: 'Prompt or schema change needs an eval merge bar',
    pattern: /\b(eval\s+threshold|gate\s+(this\s+)?(skill|prompt|schema)|routing\s+accuracy)\b/i
  },
  {
    jobId: 'feature',
    skill: 'agent-orchestrator',
    cmd: 'Open agent-orchestrator; follow AGENTS.md phase table',
    reason: 'New product capability → feature lifecycle',
    pattern:
      /\b(new\s+product\s+capability|product\s+feature|feature\s+lifecycle|grill\s+this\s+idea)\b/i
  },
  {
    jobId: 'first-hour',
    skill: 'agent-pre-commit',
    cmd: 'wk bootstrap .',
    reason: 'Fresh install path',
    pattern: /\b(never\s+installed|fresh\s+machine|first\s+install|bootstrap\s+the\s+repo)\b/i
  },
  {
    jobId: 'context',
    skill: 'agent-pre-commit',
    cmd: 'wk measure-context && wk check',
    reason: 'Fat always-on context',
    pattern: /\b(fat\s+context|bloated\s+agents\.md|context\s+budget)\b/i
  },
  {
    jobId: 'session-hygiene',
    skill: 'agent-pre-commit',
    cmd: '# New task → new session. Stacked failures → rewind. Fat history → compact with a hint.',
    reason: 'Session rot / correction stacking → hygiene SOP',
    pattern:
      /\b(session\s+hygiene|context\s+rot|dumb\s+zone|\/?rewind|correction\s+stack|stack(ing)?\s+corrections|\/compact|new\s+task\s*=\s*new\s+session)\b/i
  },
  {
    jobId: 'consumer-align',
    skill: 'agent-pre-commit',
    cmd: 'wk align .',
    reason: 'Consumer handshake drift',
    pattern: /\b(handshake\s+drift|align\s+the\s+(app\s+)?repo|wk\s+align)\b/i
  },
  {
    jobId: 'repo-hygiene',
    skill: 'agent-pre-commit',
    cmd: 'wk doctor --owned --scan ~/Documents/dev',
    reason: 'Owned-repo community files',
    pattern: /\b(missing\s+readme|wk\s+doctor|community\s+templates)\b/i
  },
  {
    jobId: 'quality-loops',
    skill: 'agent-posthog',
    cmd: 'wk loops setup --write',
    reason: 'Quality-loop Automations',
    pattern: /\b(quality\s+loops?|automations?\s+from\s+ci)\b/i
  },
  {
    jobId: 'kit-graph',
    skill: 'agent-pre-commit',
    cmd: 'wk ontology check',
    reason: 'Skill or SOP graph change',
    pattern: /\b(changed\s+a\s+skill|ontology\s+check|dangling\s+(depends-on|link))\b/i
  }
];

export function suggestJob(prompt: string): JobSuggestion {
  const text = String(prompt ?? '').trim();
  for (const rule of RULES) {
    if (rule.pattern.test(text)) {
      return {
        jobId: rule.jobId,
        skill: rule.skill,
        cmd: rule.cmd,
        reason: rule.reason
      };
    }
  }
  return {
    jobId: 'daily',
    skill: 'agent-debug',
    cmd: 'wk debug-board <project> "<symptom>"',
    reason: 'Default to debug when the job is unclear; open feature lifecycle only for a new capability'
  };
}

export type TodayJobAction = {
  label: string;
  href: string;
};

export type TodayJob = {
  id: string;
  title: string;
  blurb: string;
  why: string;
  steps: string[];
  cmd: string;
  actions: TodayJobAction[];
  skill?: string;
};

export function parseTodayJobsMarkdown(md: string): TodayJob[] {
  const jobs: TodayJob[] = [];
  const parts = String(md).split(/^## /m).slice(1);

  for (const part of parts) {
    const newline = part.indexOf('\n');
    const heading = (newline === -1 ? part : part.slice(0, newline)).trim();
    const sep = heading.indexOf('|');
    if (sep === -1) continue;

    const id = heading.slice(0, sep).trim();
    const title = heading.slice(sep + 1).trim();
    if (!id || !title) continue;

    const body = newline === -1 ? '' : part.slice(newline + 1);
    jobs.push({
      id,
      title,
      blurb: extractBlurb(body),
      why: extractWhy(body),
      steps: extractSteps(body),
      cmd: extractCommand(body),
      actions: extractActions(body),
      skill: skillForJobId(id)
    });
  }

  return jobs;
}

export function routeSkillByTriggers(
  prompt: string,
  skills: Map<string, { triggers: string[] }>
): string | null {
  const lower = String(prompt ?? '').toLowerCase();
  let best: { id: string; score: number } | null = null;
  for (const [id, meta] of skills) {
    let score = 0;
    for (const trigger of meta.triggers) {
      const t = trigger.toLowerCase().trim();
      if (t.length >= 2 && lower.includes(t)) score += t.length;
    }
    if (score === 0) continue;
    if (!best || score > best.score) best = { id, score };
  }
  return best?.id ?? null;
}

function skillForJobId(id: string): string | undefined {
  const hit = RULES.find((r) => r.jobId === id);
  return hit?.skill;
}

function extractBlurb(body: string): string {
  const match = body.match(/^>\s*.*(?:\n>\s*.*)*/m);
  if (!match) return '';
  return match[0]
    .split('\n')
    .map((line) => line.replace(/^>\s?/, ''))
    .join(' ')
    .trim();
}

function extractWhy(body: string): string {
  const lines = body.split('\n');
  const buf: string[] = [];
  let inFence = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (trimmed.startsWith('>')) {
      if (buf.length) break;
      continue;
    }
    if (/^\d+\.\s/.test(trimmed) || trimmed.startsWith('- [')) {
      if (buf.length) break;
      continue;
    }
    if (trimmed === '') {
      if (buf.length) break;
      continue;
    }
    buf.push(trimmed);
  }

  return buf.join(' ');
}

function extractSteps(body: string): string[] {
  const steps: string[] = [];
  for (const line of body.split('\n')) {
    const match = line.match(/^\s*\d+\.\s+(.+)/);
    if (match) steps.push(match[1].trim());
  }
  return steps;
}

function extractCommand(body: string): string {
  const fence = body.match(/```(?:[a-z]*)?\n([\s\S]*?)```/);
  if (!fence) return '';
  const code = fence[1] ?? '';
  return code.endsWith('\n') ? code.slice(0, -1) : code;
}

function extractActions(body: string): TodayJobAction[] {
  const actions: TodayJobAction[] = [];
  for (const line of body.split('\n')) {
    const match = line.match(/^\s*-\s*\[([^\]]+)\]\(([^)]+)\)/);
    if (match) actions.push({ label: match[1].trim(), href: match[2].trim() });
  }
  return actions;
}

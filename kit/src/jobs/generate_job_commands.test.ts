import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  COMMANDS_DIR_REL,
  INNER_LOOP_COMMANDS,
  expectedJobCommands,
  generateJobCommands,
  stripCommandFrontmatter,
  verifyJobCommands
} from './generate_job_commands.js';

const temps: string[] = [];

afterEach(() => {
  for (const dir of temps.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function tempRepo(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-commands-'));
  temps.push(root);
  fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
  fs.writeFileSync(
    path.join(root, 'docs', 'today-jobs.md'),
    `# Jobs

## daily | Typo, bug, or failed job

> Debug plus light XFN is the day-to-day default.

Most sessions are a typo.

1. **Reproduce** the symptom.
2. **Board** with \`wk debug-board\`.

\`\`\`
wk debug-board <project> "<symptom>"
\`\`\`

- [Debug skill](../skills/agent-debug/SKILL.md)

## context | Always-on context is too fat

> Rules dumps are eating the window.

1. **Measure** with \`wk measure-context\`.

\`\`\`
wk measure-context && wk check
\`\`\`

- [Context budget](../SOPs/context-budget.md)
`,
    'utf8'
  );
  return root;
}

describe('generateJobCommands', () => {
  it('exports at least three inner-loop command stubs from the jobs catalog', () => {
    const root = tempRepo();
    const files = generateJobCommands(root);
    assert.ok(files.length >= 3);
    assert.deepEqual(
      files.sort(),
      INNER_LOOP_COMMANDS.map((entry) => `${entry.slug}.md`).sort()
    );

    const debug = fs.readFileSync(path.join(root, COMMANDS_DIR_REL, 'wk-debug.md'), 'utf8');
    assert.match(debug, /^---\n/);
    assert.match(debug, /description: "Board a typo/);
    assert.match(debug, /wk debug-board/);
    assert.match(debug, /Waykit job `daily`/);

    const measure = fs.readFileSync(
      path.join(root, COMMANDS_DIR_REL, 'wk-measure-context.md'),
      'utf8'
    );
    assert.match(measure, /wk measure-context/);
    assert.match(measure, /Waykit job `context`/);

    const suggest = fs.readFileSync(path.join(root, COMMANDS_DIR_REL, 'wk-job-suggest.md'), 'utf8');
    assert.match(suggest, /wk job suggest/);

    const launch = fs.readFileSync(path.join(root, COMMANDS_DIR_REL, 'wk-launch-prompt.md'), 'utf8');
    assert.match(launch, /wk agents launch-prompt/);
  });

  it('verify fails when stubs are missing or stale', () => {
    const root = tempRepo();
    assert.equal(verifyJobCommands(root).ok, false);
    generateJobCommands(root);
    assert.equal(verifyJobCommands(root).ok, true);

    const file = path.join(root, COMMANDS_DIR_REL, 'wk-debug.md');
    fs.writeFileSync(file, `${fs.readFileSync(file, 'utf8')}\n# drift\n`, 'utf8');
    const stale = verifyJobCommands(root);
    assert.equal(stale.ok, false);
    assert.ok(stale.errors.some((msg) => msg.includes('stale')));
  });

  it('stripCommandFrontmatter leaves a Cursor-friendly body', () => {
    const root = tempRepo();
    const body = expectedJobCommands(root).get('wk-job-suggest.md') ?? '';
    const stripped = stripCommandFrontmatter(body);
    assert.equal(stripped.startsWith('---'), false);
    assert.match(stripped, /^# Suggest a Waykit job/m);
  });
});

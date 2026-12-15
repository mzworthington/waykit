import assert from 'node:assert/strict';
import fs from 'node:fs';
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
import { tempJobsRepo, tempTracker } from './job_commands_test_fixtures.js';

const temps = tempTracker();
afterEach(() => temps.cleanup());

describe('generateJobCommands', () => {
  it('exports at least three inner-loop command stubs from the jobs catalog', () => {
    const root = tempJobsRepo(temps);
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
    assert.match(suggest, /single argv/i);
    assert.doesNotMatch(suggest, /wk job suggest "\$ARGUMENTS"/);

    const launch = fs.readFileSync(path.join(root, COMMANDS_DIR_REL, 'wk-launch-prompt.md'), 'utf8');
    assert.match(launch, /skills-only/i);
    assert.match(launch, /do not.*launch/i);
    assert.match(launch, /wk agents launch-prompt/);
  });

  it('verify fails when stubs are missing or stale', () => {
    const root = tempJobsRepo(temps);
    assert.equal(verifyJobCommands(root).ok, false);
    generateJobCommands(root);
    assert.equal(verifyJobCommands(root).ok, true);

    const file = path.join(root, COMMANDS_DIR_REL, 'wk-debug.md');
    fs.appendFileSync(file, '\n# drift\n', 'utf8');
    const stale = verifyJobCommands(root);
    assert.equal(stale.ok, false);
    assert.ok(stale.errors.some((msg) => msg.includes('stale')));
  });

  it('stripCommandFrontmatter leaves a Cursor-friendly body', () => {
    const root = tempJobsRepo(temps);
    const body = expectedJobCommands(root).get('wk-job-suggest.md') ?? '';
    const stripped = stripCommandFrontmatter(body);
    assert.equal(stripped.startsWith('---'), false);
    assert.match(stripped, /^# Suggest a Waykit job/m);
  });
});

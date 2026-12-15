import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { generateJobCommands } from './generate_job_commands.js';
import {
  MANAGED_COMMANDS_MANIFEST,
  installUserJobCommands,
  userJobCommandInstallDirs
} from './install_job_commands.js';

const temps: string[] = [];

afterEach(() => {
  for (const dir of temps.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function tempRepo(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-cmd-install-'));
  temps.push(root);
  fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
  fs.writeFileSync(
    path.join(root, 'docs', 'today-jobs.md'),
    `## daily | Typo, bug, or failed job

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
`,
    'utf8'
  );
  generateJobCommands(root);
  return root;
}

describe('installUserJobCommands', () => {
  it('writes Claude frontmatter and Cursor plain markdown under the user home', () => {
    const root = tempRepo();
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-cmd-home-'));
    temps.push(home);

    const result = installUserJobCommands({ kitRepoDir: root, homedir: home });
    assert.deepEqual(result.destDirs, userJobCommandInstallDirs(home));
    assert.ok(result.written.length >= 6);

    const claude = fs.readFileSync(path.join(home, '.claude', 'commands', 'wk-debug.md'), 'utf8');
    assert.match(claude, /^---\n/);
    assert.match(claude, /description:/);

    const cursor = fs.readFileSync(path.join(home, '.cursor', 'commands', 'wk-debug.md'), 'utf8');
    assert.equal(cursor.startsWith('---'), false);
    assert.match(cursor, /^# /m);

    assert.equal(
      fs.existsSync(path.join(home, '.claude', 'commands', MANAGED_COMMANDS_MANIFEST)),
      true
    );
  });

  it('removes stale managed files and leaves custom commands alone', () => {
    const root = tempRepo();
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-cmd-home-'));
    temps.push(home);
    installUserJobCommands({ kitRepoDir: root, homedir: home });

    const claudeDir = path.join(home, '.claude', 'commands');
    fs.writeFileSync(path.join(claudeDir, 'custom.md'), '# mine\n', 'utf8');
    fs.writeFileSync(path.join(claudeDir, 'wk-debug.md'), '# old\n', 'utf8');
    fs.writeFileSync(
      path.join(claudeDir, MANAGED_COMMANDS_MANIFEST),
      `${JSON.stringify({ files: ['wk-debug.md', 'gone.md'] }, null, 2)}\n`,
      'utf8'
    );
    fs.writeFileSync(path.join(claudeDir, 'gone.md'), '# gone\n', 'utf8');

    installUserJobCommands({ kitRepoDir: root, homedir: home });
    assert.equal(fs.existsSync(path.join(claudeDir, 'gone.md')), false);
    assert.equal(fs.existsSync(path.join(claudeDir, 'custom.md')), true);
    assert.match(fs.readFileSync(path.join(claudeDir, 'wk-debug.md'), 'utf8'), /wk debug-board/);
  });
});

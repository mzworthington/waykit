import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  MANAGED_COMMANDS_MANIFEST,
  installUserJobCommands,
  userJobCommandInstallDirs
} from './install_job_commands.js';
import { tempJobsRepo, tempTracker } from './job_commands_test_fixtures.js';

const temps = tempTracker();
afterEach(() => temps.cleanup());

describe('installUserJobCommands', () => {
  it('writes Claude frontmatter and Cursor plain markdown under the user home', () => {
    const root = tempJobsRepo(temps, { generate: true });
    const home = temps.dir('waykit-cmd-home-');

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
    const root = tempJobsRepo(temps, { generate: true });
    const home = temps.dir('waykit-cmd-home-');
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

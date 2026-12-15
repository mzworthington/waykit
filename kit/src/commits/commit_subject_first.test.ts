import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const script = path.join(repoDir, 'templates/git/commit-subject-first.sh');

function run(command: string): number {
  const env = { ...process.env, PATH: '/usr/bin:/bin' };
  try {
    execFileSync('sh', [script, '--command', command], { env, stdio: 'pipe' });
    return 0;
  } catch (err: unknown) {
    const status = (err as { status?: number }).status;
    return typeof status === 'number' ? status : 1;
  }
}

describe('commit subject before the slow pre-commit checks', () => {
  it('rejects a known non-conventional subject and skips when git has no message yet', () => {
    assert.notEqual(run('git commit -m Fixed the R2 issue'), 0);
    assert.equal(run('git commit -m feat(cli): add hook'), 0);
    assert.equal(run('git -c user.name=ada commit -m feat: add hook'), 0);
    assert.notEqual(run('git commit -m feat: Add Uppercase'), 0);
    assert.equal(run('git commit'), 0);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'subject-first-'));
    const file = path.join(dir, 'msg.txt');
    fs.writeFileSync(file, 'Fixed the R2 issue\n');
    assert.notEqual(run(`git commit -F ${file}`), 0);

    const hook = fs.readFileSync(path.join(repoDir, '.husky/pre-commit'), 'utf8');
    const subjectAt = hook.indexOf('commit-subject-first.sh');
    const auditAt = hook.indexOf('bin/kit" audit');
    assert.ok(subjectAt >= 0 && auditAt > subjectAt);
  });
});

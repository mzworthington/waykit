import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  printRoleSkillGotchasResult,
  verifyRoleSkillGotchas,
  type RoleSkillGotchasResult
} from './verify_role_skill_gotchas.js';

function writeSkill(
  root: string,
  name: string,
  kind: string,
  body: string,
  opts: { gotchasFile?: boolean } = {}
): void {
  const dir = path.join(root, 'skills', name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'SKILL.md'), `---\nname: ${name}\nkind: ${kind}\n---\n${body}`);
  if (opts.gotchasFile) {
    fs.mkdirSync(path.join(dir, 'references'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'references', 'gotchas.md'), '# Gotchas\n\n_(None yet.)_\n');
  }
}

function skillRepo(
  skills: Array<{ name: string; kind: string; body: string; gotchasFile?: boolean }>
): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-role-gotchas-'));
  fs.mkdirSync(path.join(root, 'skills'));
  for (const skill of skills) {
    writeSkill(root, skill.name, skill.kind, skill.body, { gotchasFile: skill.gotchasFile });
  }
  return root;
}

describe('verifyRoleSkillGotchas', () => {
  it('fails a role skill with neither a Gotchas heading nor references/gotchas.md', () => {
    const root = skillRepo([
      { name: 'agent-tdd', kind: 'role', body: '# Role\n\nDo the work.\n' }
    ]);
    const result = verifyRoleSkillGotchas(root);
    assert.equal(result.ok, false);
    assert.deepEqual(result.missing, ['agent-tdd']);
    assert.deepEqual(result.present, []);
  });

  it('passes when the body has a Gotchas heading, including an empty stub', () => {
    const root = skillRepo([
      {
        name: 'agent-spec',
        kind: 'role',
        body: '# Role\n\n## Gotchas\n\n_(None recorded yet.)_\n'
      }
    ]);
    const result = verifyRoleSkillGotchas(root);
    assert.equal(result.ok, true);
    assert.deepEqual(result.missing, []);
    assert.deepEqual(result.present, ['agent-spec']);
  });

  it('passes when references/gotchas.md exists without a body heading', () => {
    const root = skillRepo([
      {
        name: 'agent-debug',
        kind: 'role',
        body: '# Role\n\nDebug.\n',
        gotchasFile: true
      }
    ]);
    const result = verifyRoleSkillGotchas(root);
    assert.equal(result.ok, true);
    assert.deepEqual(result.missing, []);
    assert.deepEqual(result.present, ['agent-debug']);
  });

  it('does not gate profile skills', () => {
    const root = skillRepo([
      { name: 'lang-go', kind: 'profile', body: '# Go\n\nNo gotchas section.\n' },
      {
        name: 'agent-review',
        kind: 'role',
        body: '# Role\n\n## Gotchas\n\n- Stub.\n'
      }
    ]);
    const result = verifyRoleSkillGotchas(root);
    assert.equal(result.ok, true);
    assert.deepEqual(result.missing, []);
    assert.deepEqual(result.present, ['agent-review']);
  });
});

describe('printRoleSkillGotchasResult', () => {
  it('prints missing skills as errors', () => {
    const result: RoleSkillGotchasResult = {
      ok: false,
      missing: ['agent-tdd'],
      present: []
    };
    const lines: string[] = [];
    const log = console.log;
    const error = console.error;
    console.log = (...args: unknown[]) => {
      lines.push(args.map(String).join(' '));
    };
    console.error = (...args: unknown[]) => {
      lines.push(args.map(String).join(' '));
    };
    try {
      printRoleSkillGotchasResult(result);
    } finally {
      console.log = log;
      console.error = error;
    }
    const joined = lines.join('\n');
    assert.match(joined, /ERROR:/);
    assert.match(joined, /agent-tdd/);
    assert.match(joined, /Gotchas/);
  });
});

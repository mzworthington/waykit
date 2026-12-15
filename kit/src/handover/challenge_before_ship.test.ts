import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

function read(rel: string): string {
  return fs.readFileSync(path.join(repoDir, rel), 'utf8');
}

describe('challenge-before-ship COMPLETE gate', () => {
  it('SOP requires feature challenge or skip and keeps debug light', () => {
    const sop = read('SOPs/challenge-before-ship.md');
    assert.match(sop, /agent-grill-me/);
    assert.match(sop, /do \*\*not\*\* invent a second grill skill/i);
    assert.match(sop, /Debug-only/);
    assert.match(sop, /n\/a \(debug\)/);
    assert.match(sop, /explicit skip/i);
    assert.match(sop, /Inventing `agent-challenge-\*`/);
    assert.equal(fs.existsSync(path.join(repoDir, 'skills/agent-challenge-me')), false);
  });

  it('orchestrator, pre-commit, and release wire the gate without a second grill skill', () => {
    const orch = read('skills/agent-orchestrator/SKILL.md');
    const pre = read('skills/agent-pre-commit/SKILL.md');
    const rel = read('skills/agent-release/SKILL.md');
    const grill = read('skills/agent-grill-me/SKILL.md');
    const debug = read('skills/agent-debug/SKILL.md');

    for (const body of [orch, pre, rel]) {
      assert.match(body, /challenge-before-ship/);
      assert.match(body, /agent-grill-me/);
    }

    assert.match(grill, /Challenge before ship/);
    assert.match(grill, /challenge-before-ship/);
    assert.match(grill, /Do \*\*not\*\* offer `agent-prd`/);
    assert.match(grill, /Adversarial self-review carve-out/);
    assert.match(debug, /n\/a \(debug\)/);
    assert.match(debug, /Forcing `agent-grill-me` on debug COMPLETE/);
    assert.match(rel, /\.waykit\/handover/);
    assert.doesNotMatch(rel, /Write `~\/\.agents\/handover/);
    assert.match(pre, /## Challenge/);
    assert.equal(fs.existsSync(path.join(repoDir, 'skills/agent-challenge-me')), false);
  });
});

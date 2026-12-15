import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { suggestJob } from './suggest_job.js';

describe('suggestJob', () => {
  it('routes failing CI and bugs to daily debug, not the feature lifecycle', () => {
    const a = suggestJob('Our CI build failed on main after the last merge');
    assert.equal(a.jobId, 'daily');
    assert.equal(a.skill, 'agent-debug');
    assert.match(a.reason, /debug|CI|bug/i);

    const b = suggestJob('fix a typo in the README');
    assert.equal(b.jobId, 'daily');
    assert.equal(b.skill, 'agent-debug');

    const c = suggestJob('grill this idea into a new product capability');
    assert.equal(c.jobId, 'feature');
    assert.equal(c.skill, 'agent-orchestrator');
  });

  it('routes session rot and correction stacking to session-hygiene', () => {
    const a = suggestJob('session hygiene: context rot after stacking corrections');
    assert.equal(a.jobId, 'session-hygiene');
    assert.match(a.cmd, /new task/i);

    const b = suggestJob('we are in the dumb zone, need /compact with a hint');
    assert.equal(b.jobId, 'session-hygiene');
  });
});

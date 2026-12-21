import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { cursorWorkflowArgs, planCursorAutomations, WORKSPACE_REPOS } from './cursorFleet.js';

const kitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

describe('cursor workflow provider args', () => {
  it('maps a draft-PR repo loop to a pull-request trigger and withholds PR opens on filing loops', () => {
    const plan = planCursorAutomations(WORKSPACE_REPOS, kitRoot);
    const vendor = plan.find((item) => item.id === 'vendor-pr-archlens');
    const sonar = plan.find((item) => item.id === 'sonar-finding');
    assert.ok(vendor);
    assert.ok(sonar);

    const vendorArgs = cursorWorkflowArgs(vendor);
    assert.deepEqual(vendorArgs.triggers, [
      { webhook: {} },
      { gitPullRequest: { repos: ['mzworthington/archlens'], prAction: 'opened' } },
      { cron: { schedule: '0 7 * * *' } }
    ]);
    assert.equal(vendorArgs.gitRepo, 'github.com/mzworthington/archlens');
    assert.deepEqual(vendorArgs.actions, [{ mcp: { server: 'GitHub' } }, { gitPr: {} }]);
    assert.equal(vendorArgs.disabledDefaultTools, undefined);

    const sonarArgs = cursorWorkflowArgs(sonar);
    assert.deepEqual(sonarArgs.triggers, [{ cron: { schedule: '0 8 * * 1' } }]);
    assert.deepEqual(sonarArgs.disabledDefaultTools, ['open_git_pr']);
    assert.equal(sonarArgs.gitRepo, undefined);

    const failed = plan.find((item) => item.id === 'failed-check-archlens');
    assert.ok(failed);
    const failedArgs = cursorWorkflowArgs(failed);
    assert.deepEqual(failedArgs.triggers, [
      {
        gitCiCompleted: {
          repos: ['mzworthington/archlens'],
          condition: 'failure',
          branch: 'main'
        }
      }
    ]);
    assert.deepEqual(failedArgs.disabledDefaultTools, ['open_git_pr']);
  });

  it('pins filing loops to Composer 2.5 and code-writing loops to Grok 4.7', () => {
    const plan = planCursorAutomations(WORKSPACE_REPOS, kitRoot);
    const hygiene = plan.find((item) => item.id === 'hygiene');
    const failed = plan.find((item) => item.id === 'failed-check-archlens');
    const vendor = plan.find((item) => item.id === 'vendor-pr-archlens');
    const picker = plan.find((item) => item.id === 'work-picker-archlens');
    assert.ok(hygiene);
    assert.ok(failed);
    assert.ok(vendor);
    assert.ok(picker);
    assert.equal(cursorWorkflowArgs(hygiene).model, 'composer-2.5');
    assert.equal(cursorWorkflowArgs(failed).model, 'composer-2.5');
    assert.equal(cursorWorkflowArgs(vendor).model, 'grok-4.7');
    assert.equal(cursorWorkflowArgs(picker).model, 'grok-4.7');
  });
});

import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { cursorWorkflowArgs, planCursorAutomations, WORKSPACE_REPOS } from './cursorFleet.js';
import { providerTriggers, workflowLogicalNames } from '../../../infra/cursor-automations/program.js';

const kitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

describe('pulumi cursor automation program', () => {
  it('declares one workflow resource for every fleet plan entry', () => {
    const plan = planCursorAutomations(WORKSPACE_REPOS, kitRoot);
    assert.deepEqual(
      workflowLogicalNames(kitRoot),
      plan.map((item) => item.id)
    );
  });

  it('maps a failed-check plan onto a GitHub CI completed trigger', () => {
    const plan = planCursorAutomations(WORKSPACE_REPOS, kitRoot);
    const failed = plan.find((item) => item.id === 'failed-check-archlens');
    assert.ok(failed);
    assert.deepEqual(providerTriggers(cursorWorkflowArgs(failed).triggers), [
      {
        gitCiCompleted: {
          repos: ['mzworthington/archlens'],
          condition: 'failure',
          branch: 'main'
        }
      }
    ]);
  });
});

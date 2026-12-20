import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { loadQualityLoopCatalog } from './catalog.js';
import { cursorWorkflowArgs, planCursorAutomations, WORKSPACE_REPOS } from './cursorFleet.js';
import { parseLoopsDsl, renderLoopsDsl } from './dsl.js';
import { providerTriggers, workflowLogicalNames } from '../../../infra/cursor-automations/program.js';

const kitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

describe('pulumi cursor automation program', () => {
  it('declares one workflow resource for every DSL loop in the applying repo', () => {
    const catalog = loadQualityLoopCatalog(kitRoot);
    const dsl = parseLoopsDsl(renderLoopsDsl(catalog, 'mzworthington/waykit'));
    assert.deepEqual(
      workflowLogicalNames(kitRoot, kitRoot),
      dsl.loops.map((item) => item.id)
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

  it('plans one workflow per loop in the target repo DSL', () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-program-'));
    fs.mkdirSync(path.join(targetDir, '.waykit'), { recursive: true });
    const catalog = loadQualityLoopCatalog(kitRoot);
    fs.writeFileSync(path.join(targetDir, '.waykit', 'loops.yaml'), renderLoopsDsl(catalog, 'mzworthington/archlens'));
    assert.deepEqual(workflowLogicalNames(kitRoot, targetDir), [
      'failed-check',
      'lighthouse-drop',
      'vendor-pr',
      'work-picker'
    ]);
  });
});

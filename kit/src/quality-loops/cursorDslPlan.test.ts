import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { loadQualityLoopCatalog } from './catalog.js';
import { parseLoopsDsl, renderLoopsDsl } from './dsl.js';
import { planCursorAutomationsFromDsl } from './cursorFleet.js';

const kitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

describe('planCursorAutomationsFromDsl', () => {
  it('plans one Cursor workflow per DSL loop and resolves kit prompts by id', () => {
    const catalog = loadQualityLoopCatalog(kitRoot);
    const dsl = parseLoopsDsl(renderLoopsDsl(catalog, 'mzworthington/archlens'));
    const plan = planCursorAutomationsFromDsl(dsl, catalog, kitRoot);
    assert.deepEqual(
      plan.map((item) => item.id),
      ['failed-check', 'lighthouse-drop', 'vendor-pr', 'work-picker']
    );
    const failed = plan.find((item) => item.id === 'failed-check');
    assert.equal(failed?.model, 'composer-2.5');
    assert.deepEqual(failed?.ciRepos, ['mzworthington/archlens']);
    assert.match(failed?.prompt ?? '', /File or update one Bug ticket/);
    const picker = plan.find((item) => item.id === 'work-picker');
    assert.equal(picker?.model, 'grok-4.7');
    assert.equal(picker?.cron, '0 10 * * 1');
    const vendor = plan.find((item) => item.id === 'vendor-pr');
    assert.equal(vendor?.cron, '0 7 * * *');
    assert.equal(vendor?.webhook, true);
    assert.deepEqual(vendor?.pullRequestRepos, ['mzworthington/archlens']);
    assert.equal(picker?.gitRepo, 'github.com/mzworthington/archlens');
  });
});

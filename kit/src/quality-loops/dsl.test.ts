import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parse as parseYaml } from 'yaml';
import { loadQualityLoopCatalog } from './catalog.js';
import { parseLoopsDsl, renderLoopsDsl } from './dsl.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const kitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

describe('parseLoopsDsl', () => {
  it('reads repo, provider, model, and one named loop from .waykit YAML', () => {
    const dsl = parseLoopsDsl(`
version: 1
repo: mzworthington/archlens
defaults:
  provider: cursor
  model: composer-2.5
  max_items_per_run: 1
loops:
  - id: failed-check
    name: File from a failed required check
    trigger:
      kind: git_ci_completed
      condition: failure
      branch: main
    tools: [GitHub, Linear]
    opens_pr: false
    skip_unless: the triggering required check is red
    prompt: failed-check
`);
    assert.equal(dsl.repo, 'mzworthington/archlens');
    assert.equal(dsl.defaults.provider, 'grok-build');
    assert.equal(dsl.defaults.model, 'composer-2.5');
    assert.equal(dsl.loops.length, 1);
    assert.equal(dsl.loops[0]?.id, 'failed-check');
    assert.equal(dsl.loops[0]?.name, 'File from a failed required check');
    assert.equal(dsl.loops[0]?.provider, 'grok-build');
    assert.equal(dsl.loops[0]?.model, 'composer-2.5');
    assert.equal(dsl.loops[0]?.prompt, 'failed-check');
  });

  it('keeps fleet loops on the mzworthington DSL and repo loops on an app checkout', () => {
    const dsl = parseLoopsDsl(`
version: 1
repo: mzworthington/mzworthington
defaults:
  provider: cursor
  model: composer-2.5
loops:
  - id: hygiene
    name: Hygiene
    scope: fleet
    trigger:
      kind: schedule
      cron: "0 8 * * 1"
    tools: [Linear]
    opens_pr: false
    prompt: hygiene
`);
    assert.equal(dsl.loops[0]?.scope, 'fleet');
    assert.deepEqual(dsl.loops[0]?.trigger, { kind: 'schedule', cron: '0 8 * * 1' });
  });
});

describe('renderLoopsDsl', () => {
  it('writes fleet loops only for mzworthington and repo loops for every checkout', () => {
    const catalog = loadQualityLoopCatalog(kitRoot);
    const app = parseLoopsDsl(renderLoopsDsl(catalog, 'mzworthington/archlens'));
    const fleet = parseLoopsDsl(renderLoopsDsl(catalog, 'mzworthington/mzworthington'));
    assert.deepEqual(
      app.loops.map((item) => item.id),
      ['failed-check', 'lighthouse-drop', 'vendor-pr', 'work-picker']
    );
    assert.equal(app.loops.every((item) => item.scope === 'repo'), true);
    assert.deepEqual(
      fleet.loops.filter((item) => item.scope === 'fleet').map((item) => item.id),
      ['scheduled-scout', 'rum-break', 'sonar-finding', 'hygiene']
    );
    assert.equal(fleet.loops.some((item) => item.id === 'failed-check'), true);
    assert.equal(app.defaults.provider, 'grok-build');
    assert.equal(app.loops.find((item) => item.id === 'work-picker')?.model, 'grok-4.7');
    assert.deepEqual(app.loops.find((item) => item.id === 'vendor-pr')?.triggers, [
      { kind: 'webhook' },
      { kind: 'git_pull_request', prAction: 'opened' },
      { kind: 'schedule', cron: '0 7 * * *' }
    ]);
  });

  it('reads a webhook trigger and a triggers list', () => {
    const dsl = parseLoopsDsl(`
version: 1
repo: mzworthington/archlens
defaults:
  provider: grok-build
  model: composer-2.5
loops:
  - id: vendor-pr
    name: Keep Dependabot and CodeQL as vendor PRs
    triggers:
      - kind: webhook
      - kind: git_pull_request
        pr_action: opened
    tools: [GitHub]
    opens_pr: true
    prompt: vendor-pr
`);
    assert.deepEqual(dsl.loops[0]?.triggers, [
      { kind: 'webhook' },
      { kind: 'git_pull_request', prAction: 'opened' }
    ]);
    assert.deepEqual(dsl.loops[0]?.trigger, { kind: 'webhook' });
  });

  it('writes provider grok-build on every rendered loop so a loop can pick its own provider', () => {
    const catalog = loadQualityLoopCatalog(kitRoot);
    const parsed = parseYaml(renderLoopsDsl(catalog, 'mzworthington/archlens')) as {
      loops: Array<{ id: string; provider?: string }>;
    };
    assert.equal(parsed.loops.length > 0, true);
    assert.equal(
      parsed.loops.every((item) => item.provider === 'grok-build'),
      true
    );
  });
});

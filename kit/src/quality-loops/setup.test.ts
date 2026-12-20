import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadQualityLoopCatalog } from './catalog.js';
import { LOOPS_DSL_REL, parseLoopsDsl } from './dsl.js';
import { setupQualityLoops } from './setup.js';

const kitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

describe('setupQualityLoops', () => {
  it('writes .waykit/loops.yaml once and never overwrites', () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-setup-'));
    const catalog = loadQualityLoopCatalog(kitRoot);
    const first = setupQualityLoops({
      catalog,
      kitRoot,
      targetDir,
      write: true,
      repo: 'mzworthington/archlens'
    });
    assert.deepEqual(first.written, [LOOPS_DSL_REL]);
    assert.equal(fs.existsSync(path.join(targetDir, '.cursor', 'waykit-loops')), false);
    const dsl = parseLoopsDsl(fs.readFileSync(path.join(targetDir, LOOPS_DSL_REL), 'utf8'));
    assert.equal(dsl.repo, 'mzworthington/archlens');
    assert.equal(dsl.defaults.provider, 'grok-build');
    assert.equal(
      dsl.loops.some((item) => item.id === 'failed-check'),
      true
    );

    fs.writeFileSync(path.join(targetDir, LOOPS_DSL_REL), 'operator: edit\n', 'utf8');
    const second = setupQualityLoops({
      catalog,
      kitRoot,
      targetDir,
      write: true,
      repo: 'mzworthington/archlens'
    });
    assert.deepEqual(second.written, []);
    assert.equal(fs.readFileSync(path.join(targetDir, LOOPS_DSL_REL), 'utf8'), 'operator: edit\n');
  });

  it('writes .waykit/loops.yaml and does not write a .cursor pack', () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-dsl-'));
    const catalog = loadQualityLoopCatalog(kitRoot);
    const result = setupQualityLoops({
      catalog,
      kitRoot,
      targetDir,
      write: true,
      repo: 'mzworthington/archlens'
    });
    assert.ok(result.written.includes('.waykit/loops.yaml'));
    assert.equal(fs.existsSync(path.join(targetDir, '.cursor', 'waykit-loops')), false);
    const dsl = fs.readFileSync(path.join(targetDir, '.waykit', 'loops.yaml'), 'utf8');
    assert.match(dsl, /provider: grok-build/);
    assert.match(dsl, /id: failed-check/);
    assert.doesNotMatch(dsl, /id: hygiene/);
    assert.doesNotMatch(dsl, /File or update one Bug ticket/);
  });

  it('previews the repo DSL without writing when --write is off', () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-preview-'));
    const catalog = loadQualityLoopCatalog(kitRoot);
    const result = setupQualityLoops({
      catalog,
      kitRoot,
      targetDir,
      write: false,
      repo: 'demo/repo'
    });
    assert.equal(result.written.length, 0);
    assert.equal(fs.existsSync(path.join(targetDir, LOOPS_DSL_REL)), false);
    const dsl = parseLoopsDsl(result.preview);
    assert.equal(dsl.repo, 'demo/repo');
    assert.equal(dsl.loops.find((item) => item.id === 'failed-check')?.skipUnless, 'the triggering required check is red');
    assert.equal(dsl.loops.find((item) => item.id === 'work-picker')?.model, 'grok-4.7');
    assert.equal(dsl.defaults.maxItemsPerRun, 1);
  });

  it('includes fleet loops when setup runs in the mzworthington checkout', () => {
    const catalog = loadQualityLoopCatalog(kitRoot);
    const result = setupQualityLoops({
      catalog,
      kitRoot,
      targetDir: fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-fleet-')),
      write: false,
      repo: 'mzworthington/mzworthington'
    });
    const dsl = parseLoopsDsl(result.preview);
    assert.equal(dsl.loops.find((item) => item.id === 'hygiene')?.scope, 'fleet');
    assert.equal(dsl.loops.find((item) => item.id === 'failed-check')?.scope, 'repo');
  });
});

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadQualityLoopCatalog } from './catalog.js';
import { LOOPS_PACK_REL, setupQualityLoops } from './setup.js';
import { reportLoopsStatus } from './status.js';

const kitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

describe('setupQualityLoops', () => {
  it('writes the project pack once and never overwrites', () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-setup-'));
    const catalog = loadQualityLoopCatalog(kitRoot);
    const first = setupQualityLoops({
      catalog,
      kitRoot,
      targetDir,
      write: true,
      repo: 'mzworthington/archlens'
    });
    assert.equal(first.written.length > 0, true);
    assert.ok(first.written.includes(`${LOOPS_PACK_REL}/AUTOMATE.md`));
    assert.ok(first.written.includes(`${LOOPS_PACK_REL}/overlay.yaml`));
    assert.ok(first.written.includes(`${LOOPS_PACK_REL}/failed-check.md`));

    const automate = fs.readFileSync(path.join(targetDir, LOOPS_PACK_REL, 'AUTOMATE.md'), 'utf8');
    assert.match(automate, /mzworthington\/archlens/);
    assert.match(automate, /\/automate/);
    assert.match(automate, /cursor.com\/automations/);
    assert.doesNotMatch(automate, /create-automation/);
    assert.doesNotMatch(automate, /wk mcp --install does wake/i);
    assert.match(automate, /does not wake/);
    assert.match(automate, /Stop BLOCKED|stop BLOCKED/);
    assert.match(automate, /File or update one Bug ticket/);

    fs.writeFileSync(path.join(targetDir, LOOPS_PACK_REL, 'AUTOMATE.md'), 'operator edit\n', 'utf8');
    const second = setupQualityLoops({
      catalog,
      kitRoot,
      targetDir,
      write: true,
      repo: 'mzworthington/archlens'
    });
    assert.deepEqual(second.written, []);
    assert.equal(
      fs.readFileSync(path.join(targetDir, LOOPS_PACK_REL, 'AUTOMATE.md'), 'utf8'),
      'operator edit\n'
    );

    const status = reportLoopsStatus({ catalog, targetDir });
    assert.equal(status.packPresent, true);
    assert.equal(status.outcome, 'warn');
  });

  it('previews without writing when --write is off', () => {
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
    assert.equal(fs.existsSync(path.join(targetDir, LOOPS_PACK_REL)), false);
    assert.match(result.preview, /Create these Cursor Automations/);
    assert.match(result.preview, /demo\/repo/);
  });

  it('prints the spend cap: dashboard spending URL, cron, skip_unless, and one item per run', () => {
    const catalog = loadQualityLoopCatalog(kitRoot);
    const result = setupQualityLoops({
      catalog,
      kitRoot,
      targetDir: fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-cap-')),
      write: false,
      repo: 'mzworthington/blueprint'
    });
    assert.match(result.preview, /cursor.com\/dashboard\?tab=spending/);
    assert.match(result.preview, /no per-Automation token cap/i);
    assert.match(result.preview, /Cron \(UTC\): `0 8 \* \* 1`/);
    assert.doesNotMatch(result.preview, /Cron \(UTC\): `0 11,15 \* \* 1-5`/);
    assert.match(result.preview, /Skip unless: the triggering required check is red/);
    assert.match(
      result.preview,
      /Skip unless: the event is a Dependabot security alert, a CodeQL alert, or a Dependabot security-update pull request/
    );
    assert.match(result.preview, /Cap: at most 1 item this run/);
    assert.doesNotMatch(result.preview, /every hour/i);
  });

  it('writes the dashboard pack and leaves the Cursor + Pulumi path unused', () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-no-pulumi-'));
    const catalog = loadQualityLoopCatalog(kitRoot);
    const result = setupQualityLoops({
      catalog,
      kitRoot,
      targetDir,
      write: true,
      repo: 'mzworthington/archlens'
    });
    const readme = fs.readFileSync(path.join(targetDir, LOOPS_PACK_REL, 'README.md'), 'utf8');
    assert.equal(result.written.some((rel) => rel.includes('Pulumi') || rel.includes('pulumi')), false);
    assert.equal(fs.existsSync(path.join(targetDir, 'infra', 'cursor-automations')), false);
    assert.equal(fs.existsSync(path.join(targetDir, 'Pulumi.yaml')), false);
    assert.match(readme, /cursor.com\/automations/);
    assert.match(readme, /Cursor \+ Pulumi/);
    assert.match(readme, /off by default/i);
    assert.match(readme, /skip/i);
  });
});

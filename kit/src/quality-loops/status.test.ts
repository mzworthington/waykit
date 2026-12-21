import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { loadQualityLoopCatalog, parseQualityLoopCatalog } from './catalog.js';
import { LOOPS_DSL_REL, renderLoopsDsl } from './dsl.js';
import { parseLoopsOverlay, printLoopsStatus, reportLoopsStatus } from './status.js';
import { stripAnsi } from '../cli/outcome.js';
import { fileURLToPath } from 'node:url';

const kitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

const SAMPLE = `
dashboard:
  automations: https://cursor.com/automations
  agents: https://cursor.com/agents
  integrations: https://cursor.com/dashboard/integrations
  mcp:
    - GitHub
    - Linear
prompt_prefix_heading: Cloud catalog missing (any loop)
automations:
  - id: failed-check
    name: File from a failed required check
    trigger: GitHub CI completed
    repo: single
    mcp: [GitHub, Linear]
    opens_pr: false
    prompt_heading: File from a failed required check
    model: composer-2.5
  - id: hygiene
    name: Hygiene
    trigger: Schedule
    repo: none
    mcp: [Linear]
    opens_pr: false
    prompt_heading: Hygiene
    cron: "0 8 * * 1"
    model: composer-2.5
`;

function writeDsl(targetDir: string, repo: string): void {
  const catalog = parseQualityLoopCatalog(SAMPLE);
  fs.mkdirSync(path.join(targetDir, '.waykit'), { recursive: true });
  fs.writeFileSync(path.join(targetDir, LOOPS_DSL_REL), renderLoopsDsl(catalog, repo), 'utf8');
}

describe('parseLoopsOverlay', () => {
  it('reads recorded Cursor automation UUIDs and ignores blanks', () => {
    const overlay = parseLoopsOverlay(`
project: archlens
automations:
  failed-check: 6e0d261c-86a2-4383-89f0-9162c1c10662
  hygiene:
`);
    assert.equal(overlay.project, 'archlens');
    assert.equal(overlay.automations.get('failed-check'), '6e0d261c-86a2-4383-89f0-9162c1c10662');
    assert.equal(overlay.automations.has('hygiene'), false);
  });
});

describe('reportLoopsStatus', () => {
  it('fails when .waykit/loops.yaml is missing', () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-dsl-missing-'));
    const report = reportLoopsStatus({
      catalog: parseQualityLoopCatalog(SAMPLE),
      targetDir
    });
    assert.equal(report.outcome, 'fail');
    assert.equal(report.packPresent, false);
    assert.match(report.summary, /missing \.waykit\/loops\.yaml/);
  });

  it('warns when the DSL exists but live IDs are not recorded', () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-status-'));
    writeDsl(targetDir, 'mzworthington/archlens');
    const report = reportLoopsStatus({
      catalog: parseQualityLoopCatalog(SAMPLE),
      targetDir
    });
    assert.equal(report.outcome, 'warn');
    assert.equal(report.packPresent, true);
    assert.equal(report.rows.length, 1);
    assert.equal(report.rows[0]?.id, 'failed-check');
  });

  it('is ok when live Pulumi IDs match the DSL loops', () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-status-'));
    writeDsl(targetDir, 'mzworthington/archlens');
    const report = reportLoopsStatus({
      catalog: parseQualityLoopCatalog(SAMPLE),
      targetDir,
      live: [{ logicalName: 'failed-check', id: '6e0d261c-86a2-4383-89f0-9162c1c10662' }]
    });
    assert.equal(report.outcome, 'ok');
    assert.equal(report.rows[0]?.liveId, '6e0d261c-86a2-4383-89f0-9162c1c10662');
  });
});

describe('printLoopsStatus', () => {
  it('leads a missing DSL with a bare next command, not a buried run phrase', () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-print-'));
    const report = reportLoopsStatus({
      catalog: parseQualityLoopCatalog(SAMPLE),
      targetDir
    });
    const lines: string[] = [];
    printLoopsStatus(report, (msg) => lines.push(msg), (msg) => lines.push(msg));
    const text = stripAnsi(lines.join('\n'));
    assert.match(text, /^Quality-loop Automations/m);
    assert.match(text, /missing \.waykit\/loops\.yaml/i);
    assert.match(text, /^next:$/m);
    assert.match(text, /^ {2}wk loops setup --write$/m);
    assert.doesNotMatch(text, /\.cursor\/waykit-loops/);
    assert.match(text, /fail {2}loops {2}/);
  });

  it('prints cron, one-item cap, and apply next steps from the DSL', () => {
    const catalog = loadQualityLoopCatalog(kitRoot);
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-spend-'));
    fs.mkdirSync(path.join(targetDir, '.waykit'), { recursive: true });
    fs.writeFileSync(path.join(targetDir, LOOPS_DSL_REL), renderLoopsDsl(catalog, 'mzworthington/archlens'), 'utf8');
    const report = reportLoopsStatus({ catalog, targetDir });
    const lines: string[] = [];
    printLoopsStatus(report, (msg) => lines.push(msg), (msg) => lines.push(msg));
    const text = stripAnsi(lines.join('\n'));
    assert.equal(report.rows.find((row) => row.id === 'work-picker')?.cron, '0 10 * * 1');
    assert.equal(report.rows.find((row) => row.id === 'vendor-pr')?.cron, '0 7 * * *');
    assert.equal(report.rows.some((row) => row.id === 'hygiene'), false);
    assert.match(text, /work-picker/);
    assert.match(text, /wk loops apply/);
    assert.doesNotMatch(text, /\.cursor\/waykit-loops/);
    assert.doesNotMatch(text, /wk loops pulumi init/);
    assert.doesNotMatch(text, /\.waykit\/pulumi/);
  });
});

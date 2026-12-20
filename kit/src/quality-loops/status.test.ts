import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { loadQualityLoopCatalog, parseQualityLoopCatalog } from './catalog.js';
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
    model: composer-2.5
`;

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
  it('fails when the project pack is missing', () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-status-'));
    const report = reportLoopsStatus({
      catalog: parseQualityLoopCatalog(SAMPLE),
      targetDir
    });
    assert.equal(report.outcome, 'fail');
    assert.equal(report.packPresent, false);
    assert.match(report.summary, /missing \.cursor\/waykit-loops pack/);
    assert.match(report.mcpHint, /cursor.com\/agents/);
    assert.match(report.mcpHint, /wk mcp --install/);
    assert.equal(report.rows.length, 2);
    assert.equal(report.rows[0]?.recordedId, undefined);
  });

  it('warns when the pack exists but IDs are not recorded', () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-status-'));
    fs.mkdirSync(path.join(targetDir, '.cursor', 'waykit-loops'), { recursive: true });
    const report = reportLoopsStatus({
      catalog: parseQualityLoopCatalog(SAMPLE),
      targetDir
    });
    assert.equal(report.outcome, 'warn');
    assert.equal(report.packPresent, true);
    assert.match(report.summary, /no recorded UUID/);
  });

  it('is ok when every Automation has a recorded id', () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-status-'));
    const pack = path.join(targetDir, '.cursor', 'waykit-loops');
    fs.mkdirSync(pack, { recursive: true });
    fs.writeFileSync(
      path.join(pack, 'overlay.yaml'),
      `project: demo
automations:
  failed-check: 6e0d261c-86a2-4383-89f0-9162c1c10662
  hygiene: 7e0d261c-86a2-4383-89f0-9162c1c10662
`
    );
    const report = reportLoopsStatus({
      catalog: parseQualityLoopCatalog(SAMPLE),
      targetDir
    });
    assert.equal(report.outcome, 'ok');
    assert.equal(report.rows.every((row) => row.recordedId), true);
  });

  it('loads the kit catalog for a real checkout', () => {
    const catalog = loadQualityLoopCatalog(kitRoot);
    const report = reportLoopsStatus({ catalog, targetDir: kitRoot });
    assert.equal(report.rows.length, 8);
    assert.match(report.mcpHint, /SonarQube/);
  });

  it('marks a live Automation unrecorded when the overlay UUID is blank', () => {
    const catalog = parseQualityLoopCatalog(SAMPLE);
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-live-'));
    fs.mkdirSync(path.join(targetDir, '.cursor', 'waykit-loops'), { recursive: true });
    const report = reportLoopsStatus({
      catalog,
      targetDir,
      live: [{ logicalName: 'failed-check-archlens', id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' }],
      repoName: 'archlens'
    });
    const failed = report.rows.find((row) => row.id === 'failed-check');
    assert.equal(failed?.liveId, 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
    assert.equal(failed?.recordedId, undefined);
    assert.equal(failed?.state, 'unrecorded');
    assert.equal(report.outcome, 'warn');
  });
});

describe('printLoopsStatus', () => {
  it('leads a missing pack with a bare next command, not a buried run phrase', () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-print-'));
    const report = reportLoopsStatus({
      catalog: parseQualityLoopCatalog(SAMPLE),
      targetDir
    });
    const lines: string[] = [];
    printLoopsStatus(report, (msg) => lines.push(msg), (msg) => lines.push(msg));
    const text = stripAnsi(lines.join('\n'));
    assert.match(text, /^Quality-loop Automations/m);
    assert.match(text, /missing \.cursor\/waykit-loops/i);
    assert.match(text, /^next:$/m);
    assert.match(text, /^ {2}wk loops setup --write$/m);
    assert.doesNotMatch(text, /\brun wk loops setup --write\b/);
    assert.doesNotMatch(text, /^ {2}miss {2}/m);
    assert.match(text, /fail {2}loops {2}/);
  });

  it('prints cron, one-item cap, and the dashboard spending URL', () => {
    const catalog = loadQualityLoopCatalog(kitRoot);
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-spend-'));
    fs.mkdirSync(path.join(targetDir, '.cursor', 'waykit-loops'), { recursive: true });
    const report = reportLoopsStatus({ catalog, targetDir });
    const lines: string[] = [];
    printLoopsStatus(report, (msg) => lines.push(msg), (msg) => lines.push(msg));
    const text = stripAnsi(lines.join('\n'));
    assert.match(report.mcpHint, /cursor.com\/dashboard\?tab=spending/);
    assert.match(report.mcpHint, /no per-Automation token cap/i);
    assert.equal(report.rows.find((row) => row.id === 'work-picker')?.cron, '0 8 * * 1');
    assert.equal(report.rows.find((row) => row.id === 'failed-check')?.maxItemsPerRun, 1);
    assert.match(text, /work-picker/);
    assert.match(text, /0 8 \* \* 1/);
    assert.match(text, /failed-check/);
    assert.match(text, /GitHub CI completed/);
    assert.match(text, /at most 1 item/);
    assert.match(text, /cursor.com\/dashboard\?tab=spending/);
  });

  it('prints human names, missing status, and next steps as a list', () => {
    const catalog = loadQualityLoopCatalog(kitRoot);
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-readable-'));
    fs.mkdirSync(path.join(targetDir, '.cursor', 'waykit-loops'), { recursive: true });
    const report = reportLoopsStatus({ catalog, targetDir });
    const lines: string[] = [];
    printLoopsStatus(report, (msg) => lines.push(msg), (msg) => lines.push(msg));
    const text = stripAnsi(lines.join('\n'));
    assert.match(text, /0 of 8 recorded/);
    assert.match(text, /missing\s+failed-check\s+File from a failed required check/);
    assert.match(text, /missing\s+work-picker\s+Work picker/);
    assert.doesNotMatch(text, /\bmiss\b/);
    assert.doesNotMatch(text, /no recorded id/);
    assert.match(text, /^Next$/m);
    assert.match(text, /cursor.com\/automations/);
    assert.match(text, /\.cursor\/waykit-loops\/overlay\.yaml/);
    assert.match(text, /cursor.com\/agents/);
    assert.match(text, /wk mcp --install/);
    assert.doesNotMatch(text, /Connect GitHub, Linear, PostHog/);
    assert.doesNotMatch(text, /pulumi up/i);
    assert.match(text, /Cursor \+ Pulumi/);
    assert.match(text, /off by default/i);
  });

  it('prints the recorded UUID beside a loop that has one', () => {
    const catalog = parseQualityLoopCatalog(SAMPLE);
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-uuid-'));
    const pack = path.join(targetDir, '.cursor', 'waykit-loops');
    fs.mkdirSync(pack, { recursive: true });
    fs.writeFileSync(
      path.join(pack, 'overlay.yaml'),
      `project: demo
automations:
  failed-check: 6e0d261c-86a2-4383-89f0-9162c1c10662
`
    );
    const report = reportLoopsStatus({ catalog, targetDir });
    const lines: string[] = [];
    printLoopsStatus(report, (msg) => lines.push(msg), (msg) => lines.push(msg));
    const text = stripAnsi(lines.join('\n'));
    assert.match(text, /1 of 2 recorded/);
    assert.match(text, /recorded\s+failed-check\s+File from a failed required check/);
    assert.match(text, /6e0d261c-86a2-4383-89f0-9162c1c10662/);
    assert.match(text, /missing\s+hygiene\s+Hygiene/);
  });

  it('prints unrecorded when a live Automation has no overlay UUID', () => {
    const catalog = parseQualityLoopCatalog(SAMPLE);
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-unrecorded-'));
    fs.mkdirSync(path.join(targetDir, '.cursor', 'waykit-loops'), { recursive: true });
    const report = reportLoopsStatus({
      catalog,
      targetDir,
      live: [{ logicalName: 'failed-check-archlens', id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' }],
      repoName: 'archlens'
    });
    const lines: string[] = [];
    printLoopsStatus(report, (msg) => lines.push(msg), (msg) => lines.push(msg));
    const text = stripAnsi(lines.join('\n'));
    assert.match(text, /unrecorded\s+failed-check\s+File from a failed required check/);
    assert.match(text, /aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/);
    assert.match(text, /wk loops sync/);
  });

  it('prints shared and per-repo recorded counts', () => {
    const catalog = loadQualityLoopCatalog(kitRoot);
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-scope-'));
    fs.mkdirSync(path.join(targetDir, '.cursor', 'waykit-loops'), { recursive: true });
    const report = reportLoopsStatus({ catalog, targetDir });
    const lines: string[] = [];
    printLoopsStatus(report, (msg) => lines.push(msg), (msg) => lines.push(msg));
    const text = stripAnsi(lines.join('\n'));
    assert.match(text, /0 of 4 shared recorded/);
    assert.match(text, /0 of 4 repo recorded/);
  });
});

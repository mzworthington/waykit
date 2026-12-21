import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import {
  extractPromptSections,
  loadQualityLoopCatalog,
  parseQualityLoopCatalog,
  QUALITY_LOOP_CATALOG_REL
} from './catalog.js';

const kitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

const SAMPLE = `
dashboard:
  automations: https://cursor.com/automations
  agents: https://cursor.com/agents
  integrations: https://cursor.com/dashboard/integrations
  mcp:
    - GitHub
    - Linear
    - PostHog
    - Cloudflare Observability
    - SonarQube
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
`;

describe('parseQualityLoopCatalog', () => {
  it('reads dashboard MCP names, prefix heading, and one Automation per source', () => {
    const catalog = parseQualityLoopCatalog(SAMPLE);
    assert.deepEqual(catalog.dashboard.mcp, [
      'GitHub',
      'Linear',
      'PostHog',
      'Cloudflare Observability',
      'SonarQube'
    ]);
    assert.equal(catalog.dashboard.automations, 'https://cursor.com/automations');
    assert.equal(catalog.promptPrefixHeading, 'Cloud catalog missing (any loop)');
    assert.equal(catalog.automations.length, 1);
    assert.deepEqual(catalog.automations[0], {
      id: 'failed-check',
      name: 'File from a failed required check',
      trigger: 'GitHub CI completed',
      repo: 'single',
      mcp: ['GitHub', 'Linear'],
      opensPr: false,
      promptHeading: 'File from a failed required check',
      cron: undefined,
      maxItemsPerRun: 1,
      skipUnless: undefined,
      model: 'composer-2.5'
    });
  });

  it('rejects a mapping that is missing automations', () => {
    assert.throws(() => parseQualityLoopCatalog('dashboard: {}\n'), /automations/);
  });

  it('reads cron, max_items_per_run, skip_unless, and dashboard spending as the run cap', () => {
    const catalog = parseQualityLoopCatalog(`
dashboard:
  automations: https://cursor.com/automations
  agents: https://cursor.com/agents
  integrations: https://cursor.com/dashboard/integrations
  spending: https://cursor.com/dashboard?tab=spending
  mcp: [GitHub]
prompt_prefix_heading: Cloud catalog missing (any loop)
automations:
  - id: failed-check
    name: File from a failed required check
    trigger: GitHub CI completed
    repo: single
    mcp: [GitHub]
    opens_pr: false
    prompt_heading: File from a failed required check
    cron: null
    max_items_per_run: 1
    skip_unless: the triggering required check is red
    model: composer-2.5
  - id: hygiene
    name: Hygiene
    trigger: Schedule
    repo: none
    mcp: [Linear]
    opens_pr: false
    prompt_heading: Hygiene
    cron: "0 10 * * *"
    max_items_per_run: 1
    model: composer-2.5
`);
    assert.equal(catalog.dashboard.spending, 'https://cursor.com/dashboard?tab=spending');
    assert.equal(catalog.automations[0]?.cron, undefined);
    assert.equal(catalog.automations[0]?.maxItemsPerRun, 1);
    assert.equal(catalog.automations[0]?.skipUnless, 'the triggering required check is red');
    assert.equal(catalog.automations[1]?.cron, '0 10 * * *');
    assert.equal(catalog.automations[1]?.maxItemsPerRun, 1);
  });
});

describe('extractPromptSections', () => {
  it('maps ## headings to the following text fence', () => {
    const sections = extractPromptSections(`# Title

## Cloud catalog missing (any loop)

\`\`\`text
Stop BLOCKED.
\`\`\`

## File from a failed required check

\`\`\`text
File one Bug.
\`\`\`
`);
    assert.equal(sections.get('Cloud catalog missing (any loop)'), 'Stop BLOCKED.');
    assert.equal(sections.get('File from a failed required check'), 'File one Bug.');
  });
});

describe('kit quality-loop catalog', () => {
  it('loads eight Automations whose prompt headings exist in templates/quality-loops.md', () => {
    const catalog = loadQualityLoopCatalog(kitRoot);
    const prompts = fs.readFileSync(path.join(kitRoot, 'templates/quality-loops.md'), 'utf8');
    const sections = extractPromptSections(prompts);
    assert.equal(catalog.automations.length, 8);
    assert.ok(sections.get(catalog.promptPrefixHeading));
    for (const item of catalog.automations) {
      assert.ok(sections.get(item.promptHeading), item.promptHeading);
    }
    assert.deepEqual(
      catalog.automations.map((item) => item.id),
      [
        'failed-check',
        'scheduled-scout',
        'lighthouse-drop',
        'rum-break',
        'sonar-finding',
        'vendor-pr',
        'hygiene',
        'work-picker'
      ]
    );
    assert.equal(catalog.automations.find((item) => item.id === 'work-picker')?.opensPr, true);
    assert.equal(catalog.automations.find((item) => item.id === 'failed-check')?.opensPr, false);
    assert.ok(fs.existsSync(path.join(kitRoot, QUALITY_LOOP_CATALOG_REL)));
  });

  it('caps spend with a dashboard spending URL, cron on scheduled loops, and skip_unless on event loops', () => {
    const catalog = loadQualityLoopCatalog(kitRoot);
    assert.equal(catalog.dashboard.spending, 'https://cursor.com/dashboard?tab=spending');
    for (const item of catalog.automations) {
      assert.equal(item.maxItemsPerRun, 1, item.id);
      const scheduled = item.trigger === 'Schedule' || Boolean(item.cron);
      if (scheduled) {
        assert.match(item.cron ?? '', /^\S+ \S+ \S+ \S+ \S+$/, item.id);
      }
      if (item.trigger !== 'Schedule') {
        assert.ok(item.skipUnless && item.skipUnless.length > 0, item.id);
      }
    }
    assert.equal(catalog.automations.find((item) => item.id === 'failed-check')?.skipUnless, 'the triggering required check is red');
    const vendor = catalog.automations.find((item) => item.id === 'vendor-pr');
    assert.equal(vendor?.trigger, 'GitHub Dependabot or CodeQL alert, or security-update pull request');
    assert.equal(vendor?.opensPr, true);
    assert.equal(vendor?.cron, '0 7 * * *');
    assert.equal(
      vendor?.skipUnless,
      'the event is a Dependabot security alert, a CodeQL alert, a Dependabot security-update pull request, or a daily sweep with an open alert'
    );
    assert.equal(catalog.automations.find((item) => item.id === 'work-picker')?.cron, '0 10 * * 1');
  });

  it('files on Monday 08:00, hygiene at 09:00, and plays at 10:00 UTC', () => {
    const catalog = loadQualityLoopCatalog(kitRoot);
    for (const id of ['scheduled-scout', 'lighthouse-drop', 'rum-break', 'sonar-finding']) {
      assert.equal(catalog.automations.find((item) => item.id === id)?.cron, '0 8 * * 1', id);
    }
    assert.equal(catalog.automations.find((item) => item.id === 'hygiene')?.cron, '0 9 * * 1');
    assert.equal(catalog.automations.find((item) => item.id === 'work-picker')?.cron, '0 10 * * 1');
    assert.equal(catalog.automations.find((item) => item.id === 'vendor-pr')?.cron, '0 7 * * *');
  });

  it('pins filing loops to Composer 2.5 and code-writing loops to Grok 4.7', () => {
    const catalog = loadQualityLoopCatalog(kitRoot);
    const filing = [
      'failed-check',
      'scheduled-scout',
      'lighthouse-drop',
      'rum-break',
      'sonar-finding',
      'hygiene'
    ];
    for (const id of filing) {
      assert.equal(catalog.automations.find((item) => item.id === id)?.model, 'composer-2.5', id);
    }
    assert.equal(catalog.automations.find((item) => item.id === 'vendor-pr')?.model, 'grok-4.7');
    assert.equal(catalog.automations.find((item) => item.id === 'work-picker')?.model, 'grok-4.7');
  });
});

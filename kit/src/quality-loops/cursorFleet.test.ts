import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { planCursorAutomations, WORKSPACE_REPOS } from './cursorFleet.js';

const kitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

describe('cursor automation fleet', () => {
  it('declares every catalog loop for the workspace fleet', () => {
    const plan = planCursorAutomations(WORKSPACE_REPOS, kitRoot);
    const sonar = plan.find((item) => item.id === 'sonar-finding');
    const hygiene = plan.find((item) => item.id === 'hygiene');
    const scout = plan.find((item) => item.id === 'scheduled-scout');
    const rum = plan.find((item) => item.id === 'rum-break');
    assert.equal(sonar?.cron, '0 8 * * 1');
    assert.equal(sonar?.opensPr, false);
    assert.deepEqual(sonar?.mcpServers, ['SonarQube', 'Linear']);
    assert.equal(hygiene?.cron, '0 9 * * 1');
    assert.equal(hygiene?.opensPr, false);
    assert.equal(scout?.cron, '0 8 * * 1');
    assert.equal(rum?.cron, '0 8 * * 1');
    assert.match(sonar?.prompt ?? '', /at most 1 item/);
    assert.match(sonar?.prompt ?? '', /Security for vuln or hotspot/);

    for (const repo of WORKSPACE_REPOS) {
      const picker = plan.find((item) => item.id === `work-picker-${repo.name}`);
      const vendor = plan.find((item) => item.id === `vendor-pr-${repo.name}`);
      const failed = plan.find((item) => item.id === `failed-check-${repo.name}`);
      const lighthouse = plan.find((item) => item.id === `lighthouse-drop-${repo.name}`);
      assert.equal(picker?.cron, '0 10 * * 1');
      assert.equal(picker?.gitRepo, `github.com/${repo.slug}`);
      assert.equal(picker?.opensPr, true);
      assert.deepEqual(vendor?.pullRequestRepos, [repo.slug]);
      assert.equal(vendor?.cron, '0 7 * * *');
      assert.equal(vendor?.webhook, true);
      assert.equal(vendor?.gitRepo, `github.com/${repo.slug}`);
      assert.equal(vendor?.opensPr, true);
      assert.deepEqual(failed?.ciRepos, [repo.slug]);
      assert.equal(failed?.opensPr, false);
      assert.equal(lighthouse?.cron, '0 8 * * 1');
      assert.equal(lighthouse?.gitRepo, `github.com/${repo.slug}`);
    }

    assert.equal(plan.length, 4 + WORKSPACE_REPOS.length * 4);
    assert.deepEqual(
      WORKSPACE_REPOS.map((repo) => repo.slug),
      [
        'mzworthington/archlens',
        'mzworthington/RoMini',
        'mzworthington/waykit',
        'mzworthington/steerco',
        'mzworthington/mzworthington',
        'mzworthington/react-cloudflare-template',
        'mzworthington/edge-dns',
        'mzworthington/gpio-build-monitor',
        'mzworthington/dotfiles',
        'mzworthington/ticker',
        'mzworthington/yusur'
      ]
    );
  });
});

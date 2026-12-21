import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';

const kitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const workflowPaths = [
  path.join(kitRoot, '.github/workflows/dependabot-auto-merge.yml'),
  path.join(kitRoot, 'templates/community/.github/workflows/dependabot-auto-merge.yml'),
];

type WorkflowStep = {
  name?: string;
  uses?: string;
  run?: string;
  if?: string;
  env?: Record<string, string>;
  with?: Record<string, string | boolean>;
};

type AutoMergeWorkflow = {
  on?: { pull_request_target?: unknown };
  jobs?: {
    automerge?: {
      if?: string;
      steps?: WorkflowStep[];
    };
  };
};

describe('dependabot auto-merge workflow', () => {
  it('checks out only the base SHA in the privileged pull_request_target job', () => {
    for (const filePath of workflowPaths) {
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = parseYaml(raw) as AutoMergeWorkflow;
      assert.ok(parsed.on?.pull_request_target, `${filePath} stays on pull_request_target`);
      assert.match(parsed.jobs?.automerge?.if ?? '', /dependabot\[bot\]/);
      const steps = parsed.jobs?.automerge?.steps ?? [];
      const checkout = steps.find((step) => (step.uses ?? '').startsWith('actions/checkout@'));
      assert.ok(checkout, `${filePath} checks out the trusted base commit`);
      assert.equal(checkout?.with?.ref, '${{ github.event.pull_request.base.sha }}');
      assert.equal(checkout?.with?.['persist-credentials'], false);
      assert.doesNotMatch(raw, /github\.event\.pull_request\.head\.sha/);
      assert.doesNotMatch(raw, /allow-unsafe-pr-checkout/);
    }
  });

  it('runs eligibility from a tested script instead of inline Python', () => {
    for (const filePath of workflowPaths) {
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = parseYaml(raw) as AutoMergeWorkflow;
      const steps = parsed.jobs?.automerge?.steps ?? [];
      const eligible = steps.find((step) => step.name === 'Decide whether this pull request is development-only');
      assert.ok(eligible, `${filePath} decides eligibility`);
      assert.equal(eligible?.run, 'python3 .github/scripts/dependabot_eligibility.py');
      assert.doesNotMatch(raw, /python3 - <</);
    }
  });

  it('waits and squash-merges through the tested shell script', () => {
    for (const filePath of workflowPaths) {
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = parseYaml(raw) as AutoMergeWorkflow;
      const steps = parsed.jobs?.automerge?.steps ?? [];
      const merge = steps.find((step) => step.name === 'Wait for checks and squash-merge');
      assert.ok(merge, `${filePath} waits for checks`);
      assert.equal(merge?.run, 'bash .github/scripts/dependabot_automerge.sh');
      assert.equal(merge?.env?.PR_URL, '${{ github.event.pull_request.html_url }}');
      assert.doesNotMatch(raw, /\bgh pr merge\b/);
      assert.doesNotMatch(raw, /\bjq\b/);
    }
  });
});

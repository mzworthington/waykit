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
  it('never checks out repository code in the privileged pull_request_target job', () => {
    for (const filePath of workflowPaths) {
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = parseYaml(raw) as AutoMergeWorkflow;
      assert.ok(parsed.on?.pull_request_target, `${filePath} stays on pull_request_target`);
      assert.match(parsed.jobs?.automerge?.if ?? '', /dependabot\[bot\]/);
      const steps = parsed.jobs?.automerge?.steps ?? [];
      assert.equal(
        steps.some((step) => (step.uses ?? '').startsWith('actions/checkout@')),
        false,
        `${filePath} must not check out code under pull_request_target`,
      );
      assert.doesNotMatch(raw, /actions\/checkout@/);
    }
  });

  it('reads the uv manifest from the base commit through the Contents API', () => {
    for (const filePath of workflowPaths) {
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = parseYaml(raw) as AutoMergeWorkflow;
      const steps = parsed.jobs?.automerge?.steps ?? [];
      const fetch = steps.find((step) => step.name === 'Fetch base-branch pyproject for uv manifests');
      assert.ok(fetch, `${filePath} fetches the base-branch uv manifest`);
      assert.equal(fetch?.if, "steps.metadata.outputs.package-ecosystem == 'uv'");
      assert.equal(fetch?.env?.BASE_SHA, '${{ github.event.pull_request.base.sha }}');
      assert.match(fetch?.run ?? '', /application\/vnd\.github\.raw\+json/);
      assert.match(fetch?.run ?? '', /contents\//);
      assert.match(fetch?.run ?? '', /BASE_SHA/);
    }
  });
});

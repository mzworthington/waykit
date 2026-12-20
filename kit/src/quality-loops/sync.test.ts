import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadQualityLoopCatalog } from './catalog.js';
import { parseLoopsOverlay } from './status.js';
import { liveWorkflowsFromPulumiExport, readLiveWorkflows, syncLoopsOverlay } from './sync.js';

const kitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

describe('syncLoopsOverlay', () => {
  it('writes live Pulumi workflow IDs into .waykit/loops-state.yaml from the DSL', () => {
    const catalog = loadQualityLoopCatalog(kitRoot);
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-sync-'));
    fs.mkdirSync(path.join(targetDir, '.waykit'), { recursive: true });
    fs.writeFileSync(
      path.join(targetDir, '.waykit', 'loops.yaml'),
      `version: 1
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
    tools: [GitHub, Linear]
    prompt: failed-check
  - id: work-picker
    name: Work picker
    trigger:
      kind: schedule
      cron: "0 8 * * 1"
    tools: [Linear, GitHub]
    opens_pr: true
    prompt: work-picker
`
    );

    const live = liveWorkflowsFromPulumiExport({
      deployment: {
        resources: [
          {
            type: 'cursor:index/platformWorkflow:PlatformWorkflow',
            urn: 'urn:pulumi:dev::loops-archlens::cursor:index/platformWorkflow:PlatformWorkflow::failed-check',
            id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
          },
          {
            type: 'cursor:index/platformWorkflow:PlatformWorkflow',
            urn: 'urn:pulumi:dev::loops-archlens::cursor:index/platformWorkflow:PlatformWorkflow::work-picker',
            id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
          }
        ]
      }
    });

    const result = syncLoopsOverlay({
      catalog,
      targetDir,
      repoName: 'archlens',
      live
    });
    const overlay = parseLoopsOverlay(
      fs.readFileSync(path.join(targetDir, '.waykit', 'loops-state.yaml'), 'utf8')
    );
    assert.equal(result.written, true);
    assert.equal(overlay.automations.get('failed-check'), 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
    assert.equal(overlay.automations.get('work-picker'), 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
    assert.equal(fs.existsSync(path.join(targetDir, '.cursor', 'waykit-loops')), false);
  });

  it('reads a Pulumi stack export larger than the default spawn buffer', () => {
    const kitRootFake = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-export-'));
    const project = path.join(kitRootFake, 'infra', 'cursor-automations');
    fs.mkdirSync(project, { recursive: true });
    fs.writeFileSync(path.join(project, 'Pulumi.yaml'), 'name: cursor-automations\n');
    const bin = path.join(kitRootFake, 'bin');
    fs.mkdirSync(bin);
    const payload = {
      deployment: {
        resources: [
          {
            type: 'cursor:index/platformWorkflow:PlatformWorkflow',
            urn: 'urn:pulumi:dev::cursor-automations::cursor:index/platformWorkflow:PlatformWorkflow::sonar-finding',
            id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
            padding: 'x'.repeat(1_200_000)
          }
        ]
      }
    };
    const exportPath = path.join(kitRootFake, 'export.json');
    fs.writeFileSync(exportPath, JSON.stringify(payload));
    fs.writeFileSync(
      path.join(bin, 'pulumi'),
      `#!/bin/sh
cat "${exportPath}"
`
    );
    fs.chmodSync(path.join(bin, 'pulumi'), 0o755);
    const previous = process.env.PATH;
    process.env.PATH = `${bin}${path.delimiter}${previous ?? ''}`;
    try {
      const live = readLiveWorkflows(kitRootFake);
      assert.equal(live?.length, 1);
      assert.equal(live?.[0]?.logicalName, 'sonar-finding');
      assert.equal(live?.[0]?.id, 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
    } finally {
      process.env.PATH = previous;
    }
  });

  it('reads live workflows from the kit stack even when the repo still has a leftover Pulumi tree', () => {
    const kitRootFake = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-kit-live-'));
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-repo-live-'));
    const kitProject = path.join(kitRootFake, 'infra', 'cursor-automations');
    const leftover = path.join(targetDir, '.waykit', 'pulumi', 'cursor');
    fs.mkdirSync(kitProject, { recursive: true });
    fs.mkdirSync(leftover, { recursive: true });
    fs.mkdirSync(path.join(targetDir, '.waykit'), { recursive: true });
    fs.writeFileSync(path.join(kitProject, 'Pulumi.yaml'), 'name: cursor-automations\n');
    fs.writeFileSync(path.join(leftover, 'Pulumi.yaml'), 'name: leftover\n');
    fs.writeFileSync(
      path.join(targetDir, '.waykit', 'loops.yaml'),
      `version: 1
repo: mzworthington/archlens
defaults:
  provider: grok-build
  model: composer-2.5
  max_items_per_run: 1
loops:
  - id: failed-check
    name: File from a failed required check
    provider: grok-build
    trigger:
      kind: git_ci_completed
    tools: [GitHub, Linear]
    prompt: failed-check
`
    );
    const bin = path.join(kitRootFake, 'bin');
    fs.mkdirSync(bin);
    const kitExport = path.join(kitRootFake, 'kit-export.json');
    const leftoverExport = path.join(kitRootFake, 'leftover-export.json');
    fs.writeFileSync(
      kitExport,
      JSON.stringify({
        deployment: {
          resources: [
            {
              type: 'cursor:index/platformWorkflow:PlatformWorkflow',
              urn: 'urn:pulumi:loops-archlens::cursor-automations::cursor:index/platformWorkflow:PlatformWorkflow::failed-check',
              id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
            }
          ]
        }
      })
    );
    fs.writeFileSync(
      leftoverExport,
      JSON.stringify({
        deployment: {
          resources: [
            {
              type: 'cursor:index/platformWorkflow:PlatformWorkflow',
              urn: 'urn:pulumi:dev::leftover::cursor:index/platformWorkflow:PlatformWorkflow::stale',
              id: 'cccccccc-cccc-cccc-cccc-cccccccccccc'
            }
          ]
        }
      })
    );
    fs.writeFileSync(
      path.join(bin, 'pulumi'),
      `#!/bin/sh
if [ -f "${leftover}/Pulumi.yaml" ] && pwd | grep -q leftover; then
  cat "${leftoverExport}"
  exit 0
fi
if pwd | grep -q cursor-automations; then
  cat "${kitExport}"
  exit 0
fi
exit 1
`
    );
    fs.chmodSync(path.join(bin, 'pulumi'), 0o755);
    const previous = process.env.PATH;
    process.env.PATH = `${bin}${path.delimiter}${previous ?? ''}`;
    try {
      const live = readLiveWorkflows(targetDir, kitRootFake);
      assert.equal(live?.length, 1);
      assert.equal(live?.[0]?.logicalName, 'failed-check');
      assert.equal(live?.[0]?.id, 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
    } finally {
      process.env.PATH = previous;
    }
  });
});

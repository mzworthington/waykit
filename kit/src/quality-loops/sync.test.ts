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
  it('writes live Pulumi workflow IDs into the repo overlay', () => {
    const catalog = loadQualityLoopCatalog(kitRoot);
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-sync-'));
    fs.mkdirSync(path.join(targetDir, '.cursor', 'waykit-loops'), { recursive: true });
    fs.writeFileSync(
      path.join(targetDir, '.cursor', 'waykit-loops', 'overlay.yaml'),
      `project: mzworthington/archlens
automations:
  failed-check:
  scheduled-scout:
  lighthouse-drop:
  rum-break:
  sonar-finding:
  vendor-pr:
  hygiene:
  work-picker:
`
    );

    const live = liveWorkflowsFromPulumiExport({
      deployment: {
        resources: [
          {
            type: 'cursor:index/platformWorkflow:PlatformWorkflow',
            urn: 'urn:pulumi:dev::cursor-automations::cursor:index/platformWorkflow:PlatformWorkflow::failed-check-archlens',
            id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
          },
          {
            type: 'cursor:index/platformWorkflow:PlatformWorkflow',
            urn: 'urn:pulumi:dev::cursor-automations::cursor:index/platformWorkflow:PlatformWorkflow::sonar-finding',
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
      fs.readFileSync(path.join(targetDir, '.cursor', 'waykit-loops', 'overlay.yaml'), 'utf8')
    );
    assert.equal(result.written, true);
    assert.equal(overlay.automations.get('failed-check'), 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
    assert.equal(overlay.automations.get('sonar-finding'), 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
    assert.equal(overlay.automations.has('hygiene'), false);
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
});

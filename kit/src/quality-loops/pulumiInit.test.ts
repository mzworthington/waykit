import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  ensureCursorStackBuilds,
  initCursorPulumiStack,
  kitCursorPulumiDir,
  loopsStackName
} from './pulumiInit.js';

const kitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

describe('initCursorPulumiStack', () => {
  it('does not write a Pulumi project into the target repo', () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-pulumi-kit-'));
    const result = initCursorPulumiStack({
      targetDir,
      repo: 'mzworthington/archlens'
    });
    assert.deepEqual(result.written, []);
    assert.equal(fs.existsSync(path.join(targetDir, '.waykit', 'pulumi')), false);
    assert.equal(fs.existsSync(path.join(targetDir, '.cursor', 'waykit-loops')), false);
  });

  it('keeps the Grok Build Pulumi program in the kit and names the stack from the repo', () => {
    assert.equal(kitCursorPulumiDir(kitRoot), path.join(kitRoot, 'infra', 'cursor-automations'));
    assert.equal(fs.existsSync(path.join(kitCursorPulumiDir(kitRoot), 'Pulumi.yaml')), true);
    assert.equal(loopsStackName('mzworthington/archlens'), 'loops-archlens');
  });

  it('rewrites placeholder allowBuilds so the kit stack can install', () => {
    const stackDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-pulumi-rewrite-'));
    fs.writeFileSync(
      path.join(stackDir, 'pnpm-workspace.yaml'),
      `allowBuilds:
  esbuild: set this to true or false
  protobufjs: set this to true or false
`
    );
    ensureCursorStackBuilds(stackDir);
    const workspace = fs.readFileSync(path.join(stackDir, 'pnpm-workspace.yaml'), 'utf8');
    assert.match(workspace, /esbuild:\s*true/);
    assert.match(workspace, /protobufjs:\s*true/);
    assert.doesNotMatch(workspace, /set this to true or false/);
  });

  it('keeps patched glob, minimatch, and js-yaml overrides on the kit stack', () => {
    const stackDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-pulumi-overrides-'));
    ensureCursorStackBuilds(stackDir);
    const workspace = fs.readFileSync(path.join(stackDir, 'pnpm-workspace.yaml'), 'utf8');
    assert.match(workspace, /glob@>=9\.0\.0 <15\.0\.3/);
    assert.match(workspace, /minimatch@>=11\.0\.0 <11\.0\.25/);
    assert.match(workspace, /js-yaml@>=4\.0\.0 <4\.3\.3/);
  });
});

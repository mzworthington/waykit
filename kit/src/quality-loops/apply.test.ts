import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { applyCursorLoops } from './apply.js';

const kitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

describe('applyCursorLoops', () => {
  it('refuses to apply when .waykit/loops.yaml is missing', () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-apply-'));
    const result = applyCursorLoops({
      targetDir,
      kitRepoDir: kitRoot,
      preview: true
    });
    assert.equal(result.ok, false);
    assert.match(result.detail, /missing \.waykit\/loops\.yaml/);
    assert.equal(fs.existsSync(path.join(targetDir, '.waykit', 'pulumi')), false);
  });

  it('applies from the kit Pulumi program and does not write Pulumi files into the repo', () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-apply-kit-'));
    fs.mkdirSync(path.join(targetDir, '.waykit'), { recursive: true });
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
    const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-loops-apply-bin-'));
    const log = path.join(bin, 'cwd.log');
    for (const name of ['pulumi', 'pnpm']) {
      const file = path.join(bin, name);
      fs.writeFileSync(
        file,
        `#!/bin/sh
pwd >> "${log}"
echo "$@" >> "${log}"
if [ "$1" = "config" ] && [ "$2" = "get" ]; then
  echo token
  exit 0
fi
if [ "$1" = "stack" ]; then
  exit 0
fi
exit 0
`
      );
      fs.chmodSync(file, 0o755);
    }
    const previous = process.env.PATH;
    process.env.PATH = `${bin}${path.delimiter}${previous ?? ''}`;
    try {
      const result = applyCursorLoops({
        targetDir,
        kitRepoDir: kitRoot,
        preview: true
      });
      assert.equal(result.ok, true, result.detail);
      assert.equal(fs.existsSync(path.join(targetDir, '.waykit', 'pulumi')), false);
      const recorded = fs.readFileSync(log, 'utf8');
      assert.match(recorded, new RegExp(`${kitRoot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/infra/cursor-automations`));
      assert.match(recorded, /loops-archlens/);
    } finally {
      process.env.PATH = previous;
    }
  });
});

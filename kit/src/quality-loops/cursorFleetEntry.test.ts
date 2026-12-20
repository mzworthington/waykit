import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { parse as parseYaml } from 'yaml';
import { stackEntryExportsPlan } from '../../../infra/cursor-automations/index.js';
import { ensureCursorSdk, preResolution } from '../../../infra/cursor-automations/ensure-cursor-sdk.cjs';

const require = createRequire(import.meta.url);

const projectDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../infra/cursor-automations'
);

describe('cursor automation pulumi entry', () => {
  it('exports the fleet plan from the Pulumi entry module', () => {
    assert.equal(typeof stackEntryExportsPlan, 'function');
  });

  it('belongs to the kit workspace so root typecheck resolves Pulumi', () => {
    const root = path.resolve(projectDir, '../..');
    const workspace = parseYaml(fs.readFileSync(path.join(root, 'pnpm-workspace.yaml'), 'utf8')) as {
      packages?: string[];
    };
    assert.ok(workspace.packages?.includes('infra/cursor-automations'));
    const lockfile = fs.readFileSync(path.join(root, 'pnpm-lock.yaml'), 'utf8');
    assert.match(lockfile, /^ {2}infra\/cursor-automations:/m);
  });

  it('does not commit the generated cursor SDK', () => {
    const root = path.resolve(projectDir, '../..');
    const listed = spawnSync('git', ['ls-files', '--', 'infra/cursor-automations/sdks/cursor'], {
      cwd: root,
      encoding: 'utf8'
    });
    assert.equal(listed.status, 0, listed.stderr);
    assert.deepEqual(
      listed.stdout
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line !== ''),
      ['infra/cursor-automations/sdks/cursor/package.json']
    );
    const manifest = JSON.parse(
      fs.readFileSync(path.join(root, 'infra/cursor-automations/sdks/cursor/package.json'), 'utf8')
    ) as { main?: string; exports?: unknown };
    assert.equal(manifest.main, undefined);
    assert.equal(manifest.exports, undefined);

    const ignoredGenerated = spawnSync(
      'git',
      [
        'check-ignore',
        '--no-index',
        '--',
        'infra/cursor-automations/sdks/cursor/bin/index.js',
        'infra/cursor-automations/sdks/cursor/scripts/postinstall.js',
        'infra/cursor-automations/sdks/other/pkg/index.js'
      ],
      { cwd: root, encoding: 'utf8' }
    );
    assert.equal(ignoredGenerated.status, 0, ignoredGenerated.stderr);
    assert.deepEqual(
      ignoredGenerated.stdout
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line !== '')
        .sort(),
      [
        'infra/cursor-automations/sdks/cursor/bin/index.js',
        'infra/cursor-automations/sdks/cursor/scripts/postinstall.js',
        'infra/cursor-automations/sdks/other/pkg/index.js'
      ]
    );
    const ignoredStub = spawnSync(
      'git',
      ['check-ignore', '--no-index', '--', 'infra/cursor-automations/sdks/cursor/package.json'],
      { cwd: root, encoding: 'utf8' }
    );
    assert.equal(ignoredStub.status, 1, ignoredStub.stdout);
  });

  it('leaves the Cursor + Pulumi SDK unused on a default pnpm install', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cursor-sdk-off-'));
    const project = path.join(tmp, 'infra', 'cursor-automations');
    fs.mkdirSync(project, { recursive: true });
    fs.copyFileSync(path.join(projectDir, 'Pulumi.yaml'), path.join(project, 'Pulumi.yaml'));
    const log = path.join(tmp, 'args.txt');
    const fake = path.join(tmp, 'pulumi');
    fs.writeFileSync(
      fake,
      `#!${process.execPath}
const fs = require('node:fs');
fs.writeFileSync(${JSON.stringify(log)}, process.argv.slice(2).join('\\n'));
fs.mkdirSync('sdks/cursor', { recursive: true });
fs.writeFileSync('sdks/cursor/package.json', '{"name":"@pulumi/cursor","main":"bin/index.js"}\\n');
`
    );
    fs.chmodSync(fake, 0o755);

    const skipped = ensureCursorSdk({
      root: tmp,
      pulumiBin: fake,
      env: { ...process.env, WAYKIT_CURSOR_PULUMI: undefined }
    });
    assert.equal(skipped.generated, false);
    assert.equal(skipped.skipped, true);
    assert.equal(fs.existsSync(log), false);

    const root = path.resolve(projectDir, '../..');
    const rootHooks = require(path.join(root, '.pnpmfile.cjs')) as {
      hooks: { preResolution: () => void };
    };
    const previous = process.env.WAYKIT_CURSOR_PULUMI;
    delete process.env.WAYKIT_CURSOR_PULUMI;
    try {
      rootHooks.hooks.preResolution();
    } finally {
      if (previous === undefined) delete process.env.WAYKIT_CURSOR_PULUMI;
      else process.env.WAYKIT_CURSOR_PULUMI = previous;
    }
  });

  it('regenerates a missing cursor SDK from Pulumi.yaml when the Cursor + Pulumi path is opted in', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cursor-sdk-'));
    const project = path.join(tmp, 'infra', 'cursor-automations');
    fs.mkdirSync(project, { recursive: true });
    fs.copyFileSync(path.join(projectDir, 'Pulumi.yaml'), path.join(project, 'Pulumi.yaml'));
    const log = path.join(tmp, 'args.txt');
    const fake = path.join(tmp, 'pulumi');
    fs.writeFileSync(
      fake,
      `#!${process.execPath}
const fs = require('node:fs');
fs.writeFileSync(${JSON.stringify(log)}, process.argv.slice(2).join('\\n'));
fs.mkdirSync('sdks/cursor', { recursive: true });
fs.writeFileSync('sdks/cursor/package.json', '{"name":"@pulumi/cursor","main":"bin/index.js"}\\n');
`
    );
    fs.chmodSync(fake, 0o755);

    const optedIn = { ...process.env, WAYKIT_CURSOR_PULUMI: '1' };
    const first = ensureCursorSdk({ root: tmp, pulumiBin: fake, env: optedIn });
    assert.equal(first.generated, true);
    assert.equal(fs.readFileSync(path.join(project, 'sdks/cursor/package.json'), 'utf8').includes('@pulumi/cursor'), true);
    assert.equal(fs.readFileSync(log, 'utf8'), 'install\n--no-dependencies\n--non-interactive');

    fs.writeFileSync(path.join(project, 'sdks', 'cursor', 'package.json'), '{"name":"@pulumi/cursor"}\n');
    fs.writeFileSync(log, '');
    const stub = ensureCursorSdk({ root: tmp, pulumiBin: fake, env: optedIn });
    assert.equal(stub.generated, true);
    assert.equal(fs.readFileSync(log, 'utf8'), 'install\n--no-dependencies\n--non-interactive');
    const preserved = JSON.parse(
      fs.readFileSync(path.join(project, 'sdks', 'cursor', 'package.json'), 'utf8')
    ) as { main?: string; exports?: unknown; name?: string };
    assert.equal(preserved.name, '@pulumi/cursor');
    assert.equal(preserved.main, undefined);
    assert.equal(preserved.exports, undefined);

    fs.writeFileSync(log, '');
    const second = ensureCursorSdk({ root: tmp, pulumiBin: fake, env: optedIn });
    assert.equal(second.generated, false);
    assert.equal(fs.readFileSync(log, 'utf8'), '');

    const root = path.resolve(projectDir, '../..');
    const rootHooks = require(path.join(root, '.pnpmfile.cjs')) as { hooks: { preResolution: unknown } };
    const projectHooks = require(path.join(projectDir, '.pnpmfile.cjs')) as { hooks: { preResolution: unknown } };
    assert.equal(rootHooks.hooks.preResolution, preResolution);
    assert.equal(projectHooks.hooks.preResolution, preResolution);
  });

  it('installs a pinned Pulumi CLI when pnpm install cannot find one', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cursor-sdk-'));
    const project = path.join(tmp, 'infra', 'cursor-automations');
    fs.mkdirSync(project, { recursive: true });
    fs.copyFileSync(path.join(projectDir, 'Pulumi.yaml'), path.join(project, 'Pulumi.yaml'));
    const log = path.join(tmp, 'args.txt');
    const fake = path.join(tmp, 'pulumi-bin');
    fs.writeFileSync(
      fake,
      `#!${process.execPath}
const fs = require('node:fs');
fs.writeFileSync(${JSON.stringify(log)}, process.argv.slice(2).join('\\n'));
fs.mkdirSync('sdks/cursor', { recursive: true });
fs.writeFileSync('sdks/cursor/package.json', '{"name":"@pulumi/cursor"}\\n');
`
    );
    fs.chmodSync(fake, 0o755);
    let installed = 0;
    const result = ensureCursorSdk({
      root: tmp,
      env: { ...process.env, PATH: path.dirname(process.execPath), WAYKIT_CURSOR_PULUMI: '1' },
      installPulumi: () => {
        installed += 1;
        return fake;
      }
    });
    assert.equal(installed, 1);
    assert.equal(result.generated, true);
    assert.equal(fs.readFileSync(log, 'utf8'), 'install\n--no-dependencies\n--non-interactive');
  });

  it('spawns pulumi with allowlisted bin dirs instead of the caller PATH', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cursor-sdk-path-'));
    const project = path.join(tmp, 'infra', 'cursor-automations');
    fs.mkdirSync(project, { recursive: true });
    fs.copyFileSync(path.join(projectDir, 'Pulumi.yaml'), path.join(project, 'Pulumi.yaml'));
    const decoyBin = path.join(tmp, 'decoy-bin');
    fs.mkdirSync(decoyBin);
    const hit = path.join(tmp, 'decoy-hit');
    for (const name of ['pulumi', 'curl', 'tar', 'pnpm']) {
      const file = path.join(decoyBin, name);
      fs.writeFileSync(file, `#!/bin/sh\necho ${name} >> ${JSON.stringify(hit)}\nexit 0\n`);
      fs.chmodSync(file, 0o755);
    }
    const pnpmHome = path.join(tmp, 'pnpm-home');
    fs.mkdirSync(pnpmHome);
    fs.writeFileSync(path.join(pnpmHome, 'pnpm'), '#!/bin/sh\nexit 0\n');
    fs.chmodSync(path.join(pnpmHome, 'pnpm'), 0o755);
    const pathLog = path.join(tmp, 'path.txt');
    const pnpmLog = path.join(tmp, 'pnpm-wrapper.txt');
    const modeLog = path.join(tmp, 'pnpm-mode.txt');
    const fake = path.join(tmp, 'pulumi-bin');
    fs.writeFileSync(
      fake,
      `#!${process.execPath}
const fs = require('node:fs');
const path = require('node:path');
const childPath = process.env.PATH ?? '';
fs.writeFileSync(${JSON.stringify(pathLog)}, childPath);
const privateBin = childPath.split(path.delimiter)[0];
try {
  const wrapper = path.join(privateBin, 'pnpm');
  fs.writeFileSync(${JSON.stringify(pnpmLog)}, fs.readFileSync(wrapper, 'utf8'));
  fs.writeFileSync(${JSON.stringify(modeLog)}, String(fs.statSync(wrapper).mode & 0o777));
} catch (error) {
  fs.writeFileSync(${JSON.stringify(pnpmLog)}, String(error));
}
fs.mkdirSync('sdks/cursor', { recursive: true });
fs.writeFileSync('sdks/cursor/package.json', '{"name":"@pulumi/cursor"}\\n');
`
    );
    fs.chmodSync(fake, 0o755);

    const childEnv: NodeJS.ProcessEnv = {
      ...process.env,
      PATH: `${decoyBin}${path.delimiter}/usr/bin:/bin`,
      PNPM_HOME: pnpmHome,
      WAYKIT_CURSOR_PULUMI: '1'
    };
    delete childEnv.npm_execpath;

    const result = ensureCursorSdk({
      root: tmp,
      env: childEnv,
      installPulumi: () => fake
    });

    assert.equal(result.generated, true);
    assert.equal(fs.existsSync(hit), false);
    const childPath = fs.readFileSync(pathLog, 'utf8');
    const childDirs = childPath.split(path.delimiter);
    assert.equal(childDirs.includes(decoyBin), false);
    assert.equal(childDirs.includes('/usr/bin'), true);
    assert.equal(childDirs.includes('/bin'), true);
    assert.match(childDirs[0] ?? '', /waykit-pulumi-bin-/);
    assert.equal(
      fs.readFileSync(pnpmLog, 'utf8').includes(`exec '${path.join(pnpmHome, 'pnpm')}'`),
      true
    );
    const wrapperMode = Number(fs.readFileSync(modeLog, 'utf8'));
    assert.equal(wrapperMode & 0o027, 0);
    assert.equal(wrapperMode & 0o100, 0o100);
  });

  it('installs the kit workspace when the default path leaves only the Cursor SDK stub', () => {
    const root = path.resolve(projectDir, '../..');
    const sdkDir = path.join(projectDir, 'sdks', 'cursor');
    const stub = fs.readFileSync(path.join(sdkDir, 'package.json'));
    const hidden = `${sdkDir}.hidden-default-stub-install`;
    const env = { ...process.env };
    delete env.WAYKIT_CURSOR_PULUMI;
    fs.renameSync(sdkDir, hidden);
    fs.mkdirSync(sdkDir, { recursive: true });
    fs.writeFileSync(path.join(sdkDir, 'package.json'), stub);
    try {
      const result = spawnSync('pnpm', ['install', '--frozen-lockfile'], {
        cwd: root,
        encoding: 'utf8',
        env
      });
      assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
    } finally {
      fs.rmSync(sdkDir, { recursive: true, force: true });
      fs.renameSync(hidden, sdkDir);
      spawnSync('pnpm', ['install', '--frozen-lockfile'], {
        cwd: root,
        encoding: 'utf8'
      });
    }
  });

  it('typechecks the kit when the default path leaves only the Cursor SDK stub', () => {
    const root = path.resolve(projectDir, '../..');
    const sdkDir = path.join(projectDir, 'sdks', 'cursor');
    const stub = fs.readFileSync(path.join(sdkDir, 'package.json'));
    const hidden = `${sdkDir}.hidden-default-stub-typecheck`;
    const linked = path.join(projectDir, 'node_modules', '@pulumi', 'cursor');
    const hiddenLinked = `${linked}.hidden-default-stub-typecheck`;
    fs.renameSync(sdkDir, hidden);
    fs.mkdirSync(sdkDir, { recursive: true });
    fs.writeFileSync(path.join(sdkDir, 'package.json'), stub);
    if (fs.existsSync(linked)) fs.renameSync(linked, hiddenLinked);
    try {
      const result = spawnSync('pnpm', ['typecheck'], {
        cwd: root,
        encoding: 'utf8'
      });
      assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
    } finally {
      if (fs.existsSync(hiddenLinked)) {
        fs.rmSync(linked, { recursive: true, force: true });
        fs.renameSync(hiddenLinked, linked);
      }
      fs.rmSync(sdkDir, { recursive: true, force: true });
      fs.renameSync(hidden, sdkDir);
    }
  });

  it('loads the Pulumi entry on a default install without the generated Cursor SDK', () => {
    const sdkDir = path.join(projectDir, 'sdks', 'cursor');
    const linked = path.join(projectDir, 'node_modules', '@pulumi', 'cursor');
    const hiddenSdk = `${sdkDir}.hidden-default-install`;
    const hiddenLinked = `${linked}.hidden-default-install`;
    const moved: Array<[string, string]> = [];
    const hide = (from: string, to: string) => {
      if (!fs.existsSync(from)) return;
      fs.renameSync(from, to);
      moved.push([from, to]);
    };
    try {
      hide(sdkDir, hiddenSdk);
      hide(linked, hiddenLinked);
      fs.mkdirSync(sdkDir, { recursive: true });
      fs.copyFileSync(path.join(hiddenSdk, 'package.json'), path.join(sdkDir, 'package.json'));
      const result = spawnSync(process.execPath, ['--import', 'tsx/esm', 'index.ts'], {
        cwd: projectDir,
        env: { ...process.env, PULUMI_NODEJS_STACK: '' },
        encoding: 'utf8'
      });
      assert.equal(result.status, 0, result.stderr);
    } finally {
      if (moved.some(([from]) => from === sdkDir)) {
        fs.rmSync(sdkDir, { recursive: true, force: true });
      }
      for (const [from, to] of moved.reverse()) {
        if (fs.existsSync(to)) fs.renameSync(to, from);
      }
    }
  });

  it('loads under the Node args Pulumi is configured to pass', () => {
    const manifest = parseYaml(fs.readFileSync(path.join(projectDir, 'Pulumi.yaml'), 'utf8')) as {
      runtime?: { options?: { nodeargs?: string } };
    };
    const nodeargs = manifest.runtime?.options?.nodeargs ?? '';
    const args = nodeargs.split(' ').filter((arg) => arg !== '');
    const env = { ...process.env };
    delete env.PULUMI_NODEJS_STACK;
    const result = spawnSync(process.execPath, [...args, 'index.ts'], {
      cwd: projectDir,
      env,
      encoding: 'utf8'
    });
    assert.equal(result.status, 0, result.stderr);
  });
});

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SDK_RELATIVE = path.join('infra', 'cursor-automations', 'sdks', 'cursor', 'package.json');
const FIXED_PATH_DIRS = ['/usr/bin', '/bin'];
const FIXED_PATH = FIXED_PATH_DIRS.join(':');

function fixedEnv(base) {
  return { ...(base ?? {}), PATH: FIXED_PATH };
}

function resolveOnPath(name, envPath) {
  for (const dir of (envPath ?? '').split(path.delimiter)) {
    if (typeof dir !== 'string' || dir === '') continue;
    const candidate = path.join(dir, name);
    try {
      if (fs.existsSync(candidate)) return fs.realpathSync(candidate);
    } catch {
      // ignore unreadable entries
    }
  }
  return null;
}

function resolveNode(env) {
  const base = path.basename(process.execPath);
  if (base === 'node' || base.startsWith('node.')) return process.execPath;
  return resolveOnPath('node', env.PATH);
}

function resolvePnpm(env) {
  if (typeof env.PNPM_HOME === 'string' && env.PNPM_HOME !== '') {
    const candidate = path.join(env.PNPM_HOME, 'pnpm');
    if (fs.existsSync(candidate)) return candidate;
  }
  if (typeof env.npm_execpath === 'string' && env.npm_execpath !== '') {
    if (/(^|[/\\])pnpm(\.cjs)?$/u.test(env.npm_execpath)) return env.npm_execpath;
  }
  return resolveOnPath('pnpm', env.PATH);
}

function resolveNpm(env) {
  const nodeBin = resolveNode(env);
  if (nodeBin) {
    const sibling = path.join(path.dirname(nodeBin), 'npm');
    if (fs.existsSync(sibling)) return sibling;
  }
  return resolveOnPath('npm', env.PATH);
}

function writeToolWrapper(binDir, name, target) {
  if (typeof target !== 'string' || target === '') return;
  // Wrapper execs the real absolute path so scripts like npm still resolve
  // their sibling node via $0, without putting caller PATH dirs on PATH.
  const escaped = target.replaceAll("'", "'\\''");
  const dest = path.join(binDir, name);
  // Same-user Pulumi child only. Create owner-readable, then owner-executable.
  fs.writeFileSync(dest, `#!/bin/sh\nexec '${escaped}' "$@"\n`, { mode: 0o600 });
  fs.chmodSync(dest, 0o700);
}

// Pulumi is spawned by absolute path, but `pulumi install` still shells out to
// pnpm/npm/node. Wrap only those tools into a private bin so caller PATH
// decoys (curl/tar/pulumi) cannot win, while package linking still works.
function pulumiInstallEnv(base) {
  const env = { ...(base ?? {}) };
  const binDir = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-pulumi-bin-'));
  writeToolWrapper(binDir, 'node', resolveNode(env));
  writeToolWrapper(binDir, 'npm', resolveNpm(env));
  writeToolWrapper(binDir, 'pnpm', resolvePnpm(env));
  return {
    env: { ...env, PATH: [binDir, ...FIXED_PATH_DIRS].join(':') },
    binDir
  };
}

function removePulumiBin(binDir) {
  if (typeof binDir !== 'string' || binDir === '') return;
  try {
    fs.rmSync(binDir, { recursive: true, force: true });
  } catch {
    // best-effort cleanup
  }
}

const PULUMI_VERSION = '3.255.0';
const PULUMI_SHA256 = {
  'darwin-arm64': 'adc6ae338ec877307869a26f74e5d3acc5fb2f590bfb19d00d50c3c8ed2e91b7',
  'darwin-x64': '19672db74cd9158ebde97877224c6cd18def1c8024340378e3208f6ad6539200',
  'linux-arm64': '699fbc6ea848d997e9b3645487f108d27b1b55ec807c7576406131e6e080f0e3',
  'linux-x64': 'cf559568e2c32f7fae56ea3de8ae5fa48973ba8c5aa9dd2b3dc0c8898fe50dba'
};

function findPulumi(env) {
  const safe = fixedEnv(env);
  if (fs.existsSync('/usr/bin/pulumi')) {
    const result = spawnSync('/usr/bin/pulumi', ['version'], { env: safe, stdio: 'ignore' });
    if (result.status === 0) return '/usr/bin/pulumi';
  }
  if (fs.existsSync('/bin/pulumi')) {
    const result = spawnSync('/bin/pulumi', ['version'], { env: safe, stdio: 'ignore' });
    if (result.status === 0) return '/bin/pulumi';
  }
  return null;
}

function defaultInstallPulumi() {
  const platformKey = `${process.platform}-${process.arch}`;
  const sha256 = PULUMI_SHA256[platformKey];
  if (!sha256) {
    throw new Error(`No pinned Pulumi ${PULUMI_VERSION} build for ${platformKey}`);
  }
  const root = path.join(os.homedir(), '.cache', 'waykit', 'pulumi', PULUMI_VERSION, platformKey);
  const bin = path.join(root, 'pulumi', 'pulumi');
  if (fs.existsSync(bin)) return bin;
  fs.mkdirSync(root, { recursive: true });
  const archive = path.join(root, 'pulumi.tar.gz');
  const name = `pulumi-v${PULUMI_VERSION}-${platformKey}.tar.gz`;
  const url = `https://github.com/pulumi/pulumi/releases/download/v${PULUMI_VERSION}/${name}`;
  const downloadArgs = ['--proto', '=https', '--tlsv1.2', '-fsSL', url, '-o', archive];
  const downloadEnv = { env: fixedEnv(process.env), stdio: 'inherit' };
  const download = fs.existsSync('/usr/bin/curl')
    ? spawnSync('/usr/bin/curl', downloadArgs, downloadEnv)
    : spawnSync('/bin/curl', downloadArgs, downloadEnv);
  if (download.status !== 0) {
    throw new Error(`failed to download ${url}`);
  }
  const digest = crypto.createHash('sha256').update(fs.readFileSync(archive)).digest('hex');
  if (digest !== sha256) {
    throw new Error(`Pulumi checksum mismatch for ${name}`);
  }
  const extractArgs = ['-xzf', archive, '-C', root];
  const extractEnv = { env: fixedEnv(process.env), stdio: 'inherit' };
  const extract = fs.existsSync('/usr/bin/tar')
    ? spawnSync('/usr/bin/tar', extractArgs, extractEnv)
    : spawnSync('/bin/tar', extractArgs, extractEnv);
  fs.unlinkSync(archive);
  if (extract.status !== 0 || !fs.existsSync(bin)) {
    throw new Error(`failed to extract Pulumi CLI from ${name}`);
  }
  return bin;
}

function readManifest(sdkPackage) {
  try {
    return JSON.parse(fs.readFileSync(sdkPackage, 'utf8'));
  } catch {
    return null;
  }
}

function manifestHasEntry(manifest) {
  if (!manifest || typeof manifest !== 'object') return false;
  if (typeof manifest.main === 'string' && manifest.main !== '') return true;
  return manifest.exports != null;
}

function cursorSdkIsGenerated(sdkPackage) {
  // The Dependabot stub commits package.json with no main or exports.
  // `pulumi install` rewrites that file; keep the stub and treat a gitignored
  // index.js shim (or a compiled main that is actually on disk) as generated.
  if (!fs.existsSync(sdkPackage)) return false;
  const sdkDir = path.dirname(sdkPackage);
  if (fs.existsSync(path.join(sdkDir, 'index.js'))) return true;
  const manifest = readManifest(sdkPackage);
  if (!manifestHasEntry(manifest)) return false;
  const main = typeof manifest.main === 'string' ? manifest.main : '';
  return main !== '' && fs.existsSync(path.join(sdkDir, main));
}

function restoreStub(sdkPackage, priorBytes) {
  fs.mkdirSync(path.dirname(sdkPackage), { recursive: true });
  fs.writeFileSync(sdkPackage, priorBytes);
}

function writeEntryShim(sdkDir, generatedManifest) {
  const declared = generatedManifest && typeof generatedManifest.main === 'string'
    ? generatedManifest.main.replace(/^\.\//, '')
    : '';
  const main = declared !== '' ? declared : 'bin/index.js';
  if (main === 'index.js') return;
  const contents = `'use strict';\nmodule.exports = require(${JSON.stringify(`./${main}`)});\n`;
  fs.writeFileSync(path.join(sdkDir, 'index.js'), contents);
}

function cursorPulumiEnabled(env) {
  return (env ?? process.env).WAYKIT_CURSOR_PULUMI === '1';
}

function writeStubPostinstallIfMissing(sdkDir) {
  const script = path.join(sdkDir, 'scripts', 'postinstall.js');
  if (fs.existsSync(script)) return;
  fs.mkdirSync(path.dirname(script), { recursive: true });
  fs.writeFileSync(script, "'use strict';\n");
}

function ensureCursorSdk(options = {}) {
  const env = options.env ?? process.env;
  const root = options.root ?? path.resolve(__dirname, '..', '..');
  if (!cursorPulumiEnabled(env)) {
    writeStubPostinstallIfMissing(path.dirname(path.join(root, SDK_RELATIVE)));
    return { generated: false, skipped: true };
  }
  const sdkPackage = path.join(root, SDK_RELATIVE);
  if (cursorSdkIsGenerated(sdkPackage)) {
    return { generated: false, skipped: false };
  }
  const projectDir = path.join(root, 'infra', 'cursor-automations');
  const sdkDir = path.dirname(sdkPackage);
  const priorBytes = fs.existsSync(sdkPackage) ? fs.readFileSync(sdkPackage) : null;
  const preserveStub = priorBytes !== null && !manifestHasEntry(readManifest(sdkPackage));
  const workspaceFile = path.join(projectDir, 'pnpm-workspace.yaml');
  const priorWorkspace = fs.existsSync(workspaceFile) ? fs.readFileSync(workspaceFile) : null;
  const restoreTracked = () => {
    if (preserveStub) restoreStub(sdkPackage, priorBytes);
    if (priorWorkspace) fs.writeFileSync(workspaceFile, priorWorkspace);
  };
  const pulumiBin = options.pulumiBin ?? findPulumi(env) ?? (options.installPulumi ?? defaultInstallPulumi)();
  const { env: installEnv, binDir } = pulumiInstallEnv(env);
  let result;
  try {
    result = spawnSync(pulumiBin, ['install', '--no-dependencies', '--non-interactive'], {
      cwd: projectDir,
      env: installEnv,
      stdio: 'inherit'
    });
  } finally {
    removePulumiBin(binDir);
  }
  if (result.error) {
    restoreTracked();
    throw result.error;
  }
  if (result.status !== 0) {
    restoreTracked();
    throw new Error(`pulumi install --no-dependencies failed in ${projectDir}`);
  }
  if (!fs.existsSync(sdkPackage)) {
    restoreTracked();
    throw new Error(`pulumi install did not write ${sdkPackage}`);
  }
  if (preserveStub) {
    const generatedManifest = readManifest(sdkPackage);
    restoreStub(sdkPackage, priorBytes);
    writeEntryShim(sdkDir, generatedManifest);
  }
  if (priorWorkspace) fs.writeFileSync(workspaceFile, priorWorkspace);
  return { generated: true, skipped: false };
}

function preResolution() {
  ensureCursorSdk();
}

module.exports = { ensureCursorSdk, preResolution, cursorPulumiEnabled };

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { loadLoopsDsl, loopsDslPresent } from './dsl.js';
import { ensureCursorStackBuilds, kitCursorPulumiDir, loopsStackName } from './pulumiInit.js';

export type ApplyLoopsResult = {
  ok: boolean;
  detail: string;
};

function run(command: string, args: string[], cwd: string, env: NodeJS.ProcessEnv): { status: number; stdout: string; stderr: string } {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    env,
    maxBuffer: 16 * 1024 * 1024
  });
  return {
    status: result.status ?? 1,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? ''
  };
}

function ensureToken(stackDir: string, kitRepoDir: string): void {
  const listed = run('pulumi', ['config', 'get', 'cursor:token'], stackDir, process.env);
  if (listed.status === 0 && listed.stdout.trim() !== '') return;
  const token = process.env.CURSOR_TOKEN ?? process.env.CURSOR_API_KEY;
  if (token) {
    const set = run('pulumi', ['config', 'set', '--secret', 'cursor:token', token], stackDir, process.env);
    if (set.status !== 0) {
      throw new Error(set.stderr || 'failed to set cursor:token');
    }
    return;
  }
  const legacy = path.join(kitRepoDir, 'infra', 'cursor-automations');
  if (fs.existsSync(path.join(legacy, 'Pulumi.dev.yaml'))) {
    const copied = run('pulumi', ['config', 'get', 'cursor:token'], legacy, process.env);
    if (copied.status === 0 && copied.stdout.trim() !== '') {
      const set = run('pulumi', ['config', 'set', '--secret', 'cursor:token', copied.stdout.trim()], stackDir, process.env);
      if (set.status !== 0) {
        throw new Error(set.stderr || 'failed to copy cursor:token');
      }
      return;
    }
  }
  throw new Error('cursor:token is missing; set CURSOR_TOKEN or pulumi config set --secret cursor:token');
}

export function applyCursorLoops(opts: {
  targetDir: string;
  kitRepoDir: string;
  preview: boolean;
}): ApplyLoopsResult {
  if (!loopsDslPresent(opts.targetDir)) {
    return { ok: false, detail: 'missing .waykit/loops.yaml' };
  }
  const dsl = loadLoopsDsl(opts.targetDir);
  const stackDir = kitCursorPulumiDir(opts.kitRepoDir);
  const stackName = loopsStackName(dsl.repo);
  const pulumiEnv = {
    ...process.env,
    WAYKIT_ROOT: opts.kitRepoDir,
    WAYKIT_LOOPS_REPO: opts.targetDir,
    PULUMI_NODEJS_STACK: ''
  };
  if (!fs.existsSync(path.join(stackDir, 'sdks', 'cursor', 'package.json'))) {
    const generated = run(
      'pulumi',
      ['package', 'add', 'terraform-provider', 'cursor/cursor', '0.8.0'],
      stackDir,
      pulumiEnv
    );
    if (generated.status !== 0) {
      return { ok: false, detail: generated.stderr || generated.stdout || 'pulumi package add failed' };
    }
  }
  ensureCursorStackBuilds(stackDir);
  const install = run('pnpm', ['install'], stackDir, pulumiEnv);
  if (install.status !== 0) {
    return { ok: false, detail: install.stderr || 'pnpm install failed' };
  }
  const selected = run('pulumi', ['stack', 'select', stackName], stackDir, pulumiEnv);
  if (selected.status !== 0) {
    const created = run('pulumi', ['stack', 'init', stackName], stackDir, pulumiEnv);
    if (created.status !== 0) {
      return { ok: false, detail: created.stderr || 'pulumi stack init failed' };
    }
  }
  try {
    ensureToken(stackDir, opts.kitRepoDir);
  } catch (err: unknown) {
    return { ok: false, detail: err instanceof Error ? err.message : String(err) };
  }
  const verb = opts.preview ? 'preview' : 'up';
  const applied = run('pulumi', [verb, '--yes', '--non-interactive'], stackDir, {
    ...pulumiEnv,
    WAYKIT_ROOT: opts.kitRepoDir,
    WAYKIT_LOOPS_REPO: opts.targetDir
  });
  if (applied.status !== 0) {
    return { ok: false, detail: applied.stderr || applied.stdout || `pulumi ${verb} failed` };
  }
  return { ok: true, detail: applied.stdout };
}

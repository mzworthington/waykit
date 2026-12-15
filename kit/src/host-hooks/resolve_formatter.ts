import fs from 'node:fs';
import path from 'node:path';

export interface FormatterPlan {
  command: string;
  args: string[];
  label: string;
}

/**
 * Pick a repo-local formatter for one edited file. Prefer package scripts, then
 * known config files. Returns undefined when nothing is configured (opt-in stays quiet).
 */
export function resolveFormatter(
  projectRoot: string,
  filePath: string
): FormatterPlan | undefined {
  const abs = path.isAbsolute(filePath) ? filePath : path.resolve(projectRoot, filePath);
  const rel = path.relative(projectRoot, abs);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return undefined;

  const pkg = readPackageScripts(projectRoot);
  if (pkg) {
    const runner = packageRunner(projectRoot);
    if (typeof pkg.format === 'string') {
      return { command: runner, args: ['run', 'format', '--', rel], label: 'npm-script:format' };
    }
    if (typeof pkg.fmt === 'string') {
      return { command: runner, args: ['run', 'fmt', '--', rel], label: 'npm-script:fmt' };
    }
  }

  if (hasAny(projectRoot, ['biome.json', 'biome.jsonc'])) {
    return {
      command: path.join(projectRoot, 'node_modules', '.bin', 'biome'),
      args: ['format', '--write', rel],
      label: 'biome'
    };
  }

  if (
    hasAny(projectRoot, [
      '.prettierrc',
      '.prettierrc.js',
      '.prettierrc.cjs',
      '.prettierrc.json',
      '.prettierrc.yml',
      '.prettierrc.yaml',
      'prettier.config.js',
      'prettier.config.cjs',
      'prettier.config.mjs'
    ]) ||
    pkgHasDep(projectRoot, 'prettier')
  ) {
    const bin = path.join(projectRoot, 'node_modules', '.bin', 'prettier');
    if (fs.existsSync(bin)) {
      return { command: bin, args: ['--write', rel], label: 'prettier' };
    }
  }

  if (hasAny(projectRoot, ['ruff.toml', '.ruff.toml']) || pkgHasPyProjectRuff(projectRoot)) {
    return { command: 'ruff', args: ['format', rel], label: 'ruff' };
  }

  return undefined;
}

function readPackageScripts(projectRoot: string): Record<string, unknown> | undefined {
  const pkgPath = path.join(projectRoot, 'package.json');
  if (!fs.existsSync(pkgPath)) return undefined;
  try {
    const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { scripts?: Record<string, unknown> };
    return parsed.scripts;
  } catch {
    return undefined;
  }
}

function packageRunner(projectRoot: string): string {
  if (fs.existsSync(path.join(projectRoot, 'pnpm-lock.yaml'))) return 'pnpm';
  if (fs.existsSync(path.join(projectRoot, 'yarn.lock'))) return 'yarn';
  if (fs.existsSync(path.join(projectRoot, 'bun.lockb')) || fs.existsSync(path.join(projectRoot, 'bun.lock'))) {
    return 'bun';
  }
  return 'npm';
}

function pkgHasDep(projectRoot: string, name: string): boolean {
  const pkgPath = path.join(projectRoot, 'package.json');
  if (!fs.existsSync(pkgPath)) return false;
  try {
    const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    return Boolean(parsed.dependencies?.[name] || parsed.devDependencies?.[name]);
  } catch {
    return false;
  }
}

function pkgHasPyProjectRuff(projectRoot: string): boolean {
  const file = path.join(projectRoot, 'pyproject.toml');
  if (!fs.existsSync(file)) return false;
  try {
    return /\bruff\b/.test(fs.readFileSync(file, 'utf8'));
  } catch {
    return false;
  }
}

function hasAny(projectRoot: string, names: string[]): boolean {
  return names.some((name) => fs.existsSync(path.join(projectRoot, name)));
}

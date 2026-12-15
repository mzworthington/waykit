import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { COMMANDS_DIR_REL, stripCommandFrontmatter } from './generate_job_commands.js';

export const MANAGED_COMMANDS_MANIFEST = '.waykit-managed-commands.json';

export interface InstallJobCommandsOptions {
  kitRepoDir: string;
  homedir?: string;
  destDirs?: string[];
}

export interface InstallJobCommandsResult {
  destDirs: string[];
  written: string[];
  removed: string[];
}

export function userJobCommandInstallDirs(homedir: string = os.homedir()): string[] {
  return [path.join(homedir, '.claude', 'commands'), path.join(homedir, '.cursor', 'commands')];
}

function listKitCommandFiles(kitRepoDir: string): string[] {
  const dir = path.join(kitRepoDir, COMMANDS_DIR_REL);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.md') && name.toLowerCase() !== 'readme.md')
    .sort();
}

function readManifest(destDir: string): { files: string[] } {
  const file = path.join(destDir, MANAGED_COMMANDS_MANIFEST);
  if (!fs.existsSync(file)) return { files: [] };
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as { files?: unknown };
    const files = Array.isArray(raw.files)
      ? raw.files.filter((n): n is string => typeof n === 'string')
      : [];
    return { files };
  } catch {
    return { files: [] };
  }
}

function writeManifest(destDir: string, files: string[]): void {
  fs.writeFileSync(
    path.join(destDir, MANAGED_COMMANDS_MANIFEST),
    `${JSON.stringify({ files }, null, 2)}\n`,
    'utf8'
  );
}

function isCursorCommandsDir(destDir: string): boolean {
  return path.basename(path.dirname(destDir)) === '.cursor' && path.basename(destDir) === 'commands';
}

/**
 * Copy kit-generated job commands into user Claude/Cursor command dirs.
 * Claude keeps YAML frontmatter; Cursor gets a plain-markdown body.
 * Refreshes kit-managed files only via the manifest.
 */
export function installUserJobCommands(opts: InstallJobCommandsOptions): InstallJobCommandsResult {
  const homedir = opts.homedir ?? os.homedir();
  const stubs = listKitCommandFiles(opts.kitRepoDir);
  const srcDir = path.join(opts.kitRepoDir, COMMANDS_DIR_REL);
  const destDirs = opts.destDirs ?? userJobCommandInstallDirs(homedir);
  const written: string[] = [];
  const removed: string[] = [];

  for (const destDir of destDirs) {
    fs.mkdirSync(destDir, { recursive: true });
    const previous = new Set(readManifest(destDir).files);
    const next = new Set(stubs);
    const stripFrontmatter = isCursorCommandsDir(destDir);

    for (const name of previous) {
      if (next.has(name)) continue;
      const stale = path.join(destDir, name);
      if (fs.existsSync(stale)) {
        fs.unlinkSync(stale);
        removed.push(stale);
      }
    }

    for (const name of stubs) {
      const from = path.join(srcDir, name);
      const to = path.join(destDir, name);
      const raw = fs.readFileSync(from, 'utf8');
      const body = stripFrontmatter ? stripCommandFrontmatter(raw) : raw;
      fs.writeFileSync(to, body.endsWith('\n') ? body : `${body}\n`, 'utf8');
      written.push(to);
    }

    writeManifest(destDir, stubs);
  }

  return { destDirs, written, removed };
}

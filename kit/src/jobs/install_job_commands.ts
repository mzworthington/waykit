import os from 'node:os';
import path from 'node:path';
import { installManagedMarkdownFiles } from '../shared/managed_markdown_install.js';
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
  return installManagedMarkdownFiles({
    srcDir: path.join(opts.kitRepoDir, COMMANDS_DIR_REL),
    destDirs: opts.destDirs ?? userJobCommandInstallDirs(homedir),
    manifestName: MANAGED_COMMANDS_MANIFEST,
    transform: (_fileName, body, destDir) =>
      isCursorCommandsDir(destDir) ? stripCommandFrontmatter(body) : body
  });
}

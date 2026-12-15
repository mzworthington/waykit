import os from 'node:os';
import path from 'node:path';
import { installManagedMarkdownFiles } from '../shared/managed_markdown_install.js';
import { AGENTS_DIR_REL } from './generate_subagent_stubs.js';

export const MANAGED_AGENTS_MANIFEST = '.waykit-managed-agents.json';

export interface InstallSubagentStubsOptions {
  kitRepoDir: string;
  homedir?: string;
  destDirs?: string[];
}

export interface InstallSubagentStubsResult {
  destDirs: string[];
  written: string[];
  removed: string[];
}

export function userSubagentInstallDirs(homedir: string = os.homedir()): string[] {
  return [path.join(homedir, '.cursor', 'agents'), path.join(homedir, '.claude', 'agents')];
}

/**
 * Copy kit-generated stubs into user Cursor/Claude agent dirs.
 * Refreshes kit-managed files only; never writes product `.cursor/agents`
 * and never deletes custom agent files outside the manifest.
 */
export function installUserSubagentStubs(
  opts: InstallSubagentStubsOptions
): InstallSubagentStubsResult {
  const homedir = opts.homedir ?? os.homedir();
  return installManagedMarkdownFiles({
    srcDir: path.join(opts.kitRepoDir, AGENTS_DIR_REL),
    destDirs: opts.destDirs ?? userSubagentInstallDirs(homedir),
    manifestName: MANAGED_AGENTS_MANIFEST
  });
}

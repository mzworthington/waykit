import os from 'node:os';
import path from 'node:path';
import { installTddGuardHooks } from '../tdd-guard/install_hooks.js';
import { installUserSubagentStubs } from '../skills/install_subagent_stubs.js';
import { installSkillProfile } from '../skills/skill_profile.js';
import type { McpHostId } from './mcp_hosts.js';
import { initProject } from './init_project.js';

export type BootstrapProjectOptions = {
  targetDir: string;
  mcpProfile: string;
  hosts: readonly McpHostId[];
  kitRepoDir: string;
  homedir?: string;
};

export type BootstrapProjectResult = {
  targetDir: string;
  mcpProfile: string;
  tddGuard: { cursorHooks: string; claudeSettings: string };
  skillsProfile: string;
  agentsInstalled: boolean;
};

/** One-shot day-1 setup: init + core skills + TDD Guard + host agent stubs. */
export function bootstrapProject(options: BootstrapProjectOptions): BootstrapProjectResult {
  const { targetDir, mcpProfile, hosts, kitRepoDir } = options;

  initProject({
    targetDir,
    mcpProfile,
    installMCP: true,
    installIDE: true,
    installHook: true,
    kitRepoDir,
    hosts
  });

  const homedir = options.homedir ?? os.homedir();
  installSkillProfile({
    repoDir: kitRepoDir,
    profile: 'core',
    homedir
  });

  const tddGuard = installTddGuardHooks(targetDir);
  installUserSubagentStubs({
    kitRepoDir,
    homedir
  });

  console.log(`Next: wk job suggest "<what you are doing>" (or open docs/today-jobs.md).`);
  console.log(`Bootstrap complete: ${path.resolve(targetDir)}`);

  return {
    targetDir,
    mcpProfile,
    tddGuard,
    skillsProfile: 'core',
    agentsInstalled: true
  };
}

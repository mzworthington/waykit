import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { stringify as stringifyYaml } from 'yaml';
import type { QualityLoopCatalog } from './catalog.js';
import { fleetLogicalName, WORKSPACE_REPOS, type WorkspaceRepo } from './cursorFleet.js';
import { LOOPS_OVERLAY_REL, readLoopsOverlay } from './status.js';

export type LiveWorkflow = {
  logicalName: string;
  id: string;
};

export type SyncLoopsOverlayResult = {
  written: boolean;
  recorded: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function readLiveWorkflows(kitRoot: string): LiveWorkflow[] | undefined {
  const cwd = path.join(kitRoot, 'infra', 'cursor-automations');
  if (!fs.existsSync(path.join(cwd, 'Pulumi.yaml'))) return undefined;
  const exported = spawnSync('pulumi', ['stack', 'export'], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024
  });
  if (exported.status !== 0 || !exported.stdout) return undefined;
  try {
    return liveWorkflowsFromPulumiExport(JSON.parse(exported.stdout) as unknown);
  } catch {
    return undefined;
  }
}

export function liveWorkflowsFromPulumiExport(raw: unknown): LiveWorkflow[] {
  if (!isRecord(raw) || !isRecord(raw.deployment) || !Array.isArray(raw.deployment.resources)) {
    return [];
  }
  const live: LiveWorkflow[] = [];
  for (const resource of raw.deployment.resources) {
    if (!isRecord(resource)) continue;
    if (resource.type !== 'cursor:index/platformWorkflow:PlatformWorkflow') continue;
    if (typeof resource.id !== 'string' || resource.id.trim() === '') continue;
    if (typeof resource.urn !== 'string') continue;
    const logicalName = resource.urn.split('::').at(-1);
    if (!logicalName) continue;
    live.push({ logicalName, id: resource.id.trim() });
  }
  return live;
}

export function workspaceRepoFor(repoName: string, project: string | undefined): WorkspaceRepo | undefined {
  const needle = repoName.trim().toLowerCase();
  const projectNeedle = project?.trim().toLowerCase();
  return WORKSPACE_REPOS.find((repo) => {
    if (repo.name.toLowerCase() === needle) return true;
    if (repo.slug.toLowerCase() === needle) return true;
    if (projectNeedle && repo.slug.toLowerCase() === projectNeedle) return true;
    return false;
  });
}

export function overlayIdsFromLive(
  catalog: QualityLoopCatalog,
  repo: WorkspaceRepo,
  live: readonly LiveWorkflow[]
): Map<string, string> {
  const byName = new Map(live.map((item) => [item.logicalName, item.id]));
  const ids = new Map<string, string>();
  for (const item of catalog.automations) {
    const logicalName = fleetLogicalName(item.id, repo, item.repo);
    const id = byName.get(logicalName);
    if (id) ids.set(item.id, id);
  }
  return ids;
}

function overlayBody(project: string, catalog: QualityLoopCatalog, ids: Map<string, string>): string {
  const automations: Record<string, string> = {};
  for (const item of catalog.automations) {
    automations[item.id] = ids.get(item.id) ?? '';
  }
  return `# Recorded Cursor Automation UUIDs. wk loops sync writes this file from live Automations.
# wk loops status reads this file. Do not put secrets here.
${stringifyYaml({ project, automations }).trimEnd()}
`;
}

export function syncLoopsOverlay(opts: {
  catalog: QualityLoopCatalog;
  targetDir: string;
  repoName: string;
  live: readonly LiveWorkflow[];
}): SyncLoopsOverlayResult {
  const overlay = readLoopsOverlay(opts.targetDir);
  const repo = workspaceRepoFor(opts.repoName, overlay.project);
  if (!repo) {
    return { written: false, recorded: overlay.automations.size };
  }
  const ids = overlayIdsFromLive(opts.catalog, repo, opts.live);
  const project = overlay.project ?? repo.slug;
  const filePath = path.join(opts.targetDir, LOOPS_OVERLAY_REL);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, overlayBody(project, opts.catalog, ids), 'utf8');
  return { written: true, recorded: ids.size };
}

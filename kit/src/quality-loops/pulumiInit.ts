import fs from 'node:fs';
import path from 'node:path';

export const CURSOR_PULUMI_REL = '.waykit/pulumi/cursor';

export type InitCursorPulumiResult = {
  written: string[];
};

function writeIfMissing(filePath: string, body: string): boolean {
  if (fs.existsSync(filePath)) return false;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, body, 'utf8');
  return true;
}

function projectName(repo: string): string {
  const name = repo.split('/').at(-1) ?? repo;
  return `loops-${name.replace(/[^A-Za-z0-9_.-]/g, '-')}`;
}

function pulumiYaml(repo: string): string {
  return `name: ${projectName(repo)}
description: Cursor quality-loop automations for ${repo}
runtime:
  name: nodejs
  options:
    typescript: true
    packagemanager: pnpm
    nodeargs: "--import tsx/esm"
packages:
  cursor:
    source: pulumi/pulumi/terraform-provider
    version: 1.5.0
    parameters:
      - cursor/cursor
      - 0.8.0
`;
}

function pnpmWorkspaceYaml(): string {
  return `packages:
  - "."

allowBuilds:
  '@pulumi/cursor@file:sdks/cursor': true
  esbuild: true
  protobufjs: true

overrides:
  "glob@>=9.0.0 <15.0.3": '>=15.0.3'
  'minimatch@10': '>=11.0.25'
  'minimatch@>=11.0.0 <11.0.25': '>=11.0.25'
  'cross-spawn@>=7.0.0 <7.1.0': '>=7.1.0'
  'tar@<8.0.2': '>=8.0.2'
  'semver@>=7.0.0 <7.8.6': '>=7.8.6'
  'js-yaml@>=4.0.0 <4.3.3': '>=4.3.3 <5'
`;
}

function packageJson(): string {
  return `{
  "name": "waykit-cursor-loops",
  "private": true,
  "type": "module",
  "main": "index.ts",
  "dependencies": {
    "@pulumi/cursor": "file:sdks/cursor",
    "@pulumi/pulumi": "^3.278.0"
  },
  "devDependencies": {
    "tsx": "^4.23.15"
  }
}
`;
}

function indexTs(): string {
  return `import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import * as pulumi from "@pulumi/pulumi";

const requireCursorSdk = createRequire(import.meta.url);

type CursorSdk = {
  Provider: new (name: string, args: { token: pulumi.Input<string> }) => object;
  PlatformWorkflow: new (
    name: string,
    args: Record<string, unknown>,
    opts: { provider: object }
  ) => { id: pulumi.Output<string> };
};

function kitRoot(): string {
  return process.env.WAYKIT_ROOT ?? path.join(os.homedir(), ".agents");
}

async function defineWorkflows(): Promise<pulumi.Output<string>[]> {
  const kit = kitRoot();
  const catalogMod = await import(pathToFileURL(path.join(kit, "kit/src/quality-loops/catalog.ts")).href);
  const dslMod = await import(pathToFileURL(path.join(kit, "kit/src/quality-loops/dsl.ts")).href);
  const fleetMod = await import(pathToFileURL(path.join(kit, "kit/src/quality-loops/cursorFleet.ts")).href);
  const programMod = await import(pathToFileURL(path.join(kit, "infra/cursor-automations/program.ts")).href);
  const repoDir = path.resolve(process.cwd(), "../../..");
  const catalog = catalogMod.loadQualityLoopCatalog(kit);
  const dsl = dslMod.loadLoopsDsl(repoDir);
  const cursor = requireCursorSdk("@pulumi/cursor") as CursorSdk;
  const provider = new cursor.Provider("cursor", {
    token: new pulumi.Config("cursor").requireSecret("token")
  });
  return fleetMod.planCursorAutomationsFromDsl(dsl, catalog, kit).map((item: { id: string }) => {
    const args = fleetMod.cursorWorkflowArgs(item);
    const workflow = new cursor.PlatformWorkflow(
      args.logicalName,
      {
        name: args.name,
        prompt: args.prompt,
        enabled: args.enabled,
        memoryEnabled: args.memoryEnabled,
        gitRepo: args.gitRepo,
        model: args.model,
        disabledDefaultTools: args.disabledDefaultTools ? [...args.disabledDefaultTools] : undefined,
        triggers: programMod.providerTriggers(args.triggers),
        actions: args.actions.map((action: { mcp?: { server: string }; gitPr?: Record<string, never> }) => {
          if (action.mcp) return { mcp: { server: action.mcp.server } };
          return { gitPr: {} };
        })
      },
      { provider }
    );
    return workflow.id;
  });
}

export const workflowIds = (process.env.PULUMI_NODEJS_STACK ?? "") !== "" ? await defineWorkflows() : [];
`;
}

export function ensureCursorStackBuilds(stackDir: string): void {
  fs.writeFileSync(path.join(stackDir, 'pnpm-workspace.yaml'), pnpmWorkspaceYaml(), 'utf8');
}

export function kitCursorPulumiDir(kitRoot: string): string {
  return path.join(kitRoot, 'infra', 'cursor-automations');
}

export function loopsStackName(repo: string): string {
  return projectName(repo);
}

export function initCursorPulumiStack(_opts: { targetDir: string; repo: string }): InitCursorPulumiResult {
  return { written: [] };
}

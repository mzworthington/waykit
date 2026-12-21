import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import * as pulumi from "@pulumi/pulumi";
import { loadQualityLoopCatalog } from "../../kit/src/quality-loops/catalog.js";
import { cursorWorkflowArgs, planCursorAutomationsFromDsl } from "../../kit/src/quality-loops/cursorFleet.js";
import { loadLoopsDsl } from "../../kit/src/quality-loops/dsl.js";
import { providerTriggers, workflowLogicalNames } from "./program.js";

const requireCursorSdk = createRequire(import.meta.url);

type CursorProvider = object;

type CursorSdk = {
  Provider: new (name: string, args: { token: pulumi.Input<string> }) => CursorProvider;
  PlatformWorkflow: new (
    name: string,
    args: {
      name: string;
      prompt: string;
      enabled: boolean;
      memoryEnabled: boolean;
      gitRepo?: string;
      model?: string;
      disabledDefaultTools?: string[];
      triggers: Array<
        | { cron: { schedule: string } }
        | { gitPullRequest: { repos: string[]; prAction: string } }
        | { gitCiCompleted: { repos: string[]; condition: string; branch: string } }
        | { webhook: Record<string, never> }
      >;
      actions: Array<{ mcp: { server: string } } | { gitPr: Record<string, never> }>;
    },
    opts: { provider: CursorProvider }
  ) => { id: pulumi.Output<string> };
};

function loadCursorSdk(): CursorSdk {
  return requireCursorSdk("@pulumi/cursor") as CursorSdk;
}

export const stackEntryExportsPlan = workflowLogicalNames;

const kitRoot = fileURLToPath(new URL("../..", import.meta.url));

function insidePulumi(): boolean {
  return (process.env.PULUMI_NODEJS_STACK ?? "") !== "";
}

function defineWorkflows(): pulumi.Output<string>[] {
  const cursor = loadCursorSdk();
  const provider = new cursor.Provider("cursor", {
    token: new pulumi.Config("cursor").requireSecret("token")
  });
  const repoDir = process.env.WAYKIT_LOOPS_REPO ?? kitRoot;
  const catalog = loadQualityLoopCatalog(kitRoot);
  const dsl = loadLoopsDsl(repoDir);
  return planCursorAutomationsFromDsl(dsl, catalog, kitRoot).map((item) => {
    const args = cursorWorkflowArgs(item);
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
        triggers: providerTriggers(args.triggers),
        actions: args.actions.map((action) => {
          if ("mcp" in action) {
            return { mcp: { server: action.mcp.server } };
          }
          return { gitPr: {} };
        })
      },
      { provider }
    );
    return workflow.id;
  });
}

export const workflowIds = insidePulumi() ? defineWorkflows() : [];

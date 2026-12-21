import { loadQualityLoopCatalog } from "../../kit/src/quality-loops/catalog.js";
import {
  cursorWorkflowArgs,
  planCursorAutomationsFromDsl,
  type CursorWorkflowArgs
} from "../../kit/src/quality-loops/cursorFleet.js";
import { loadLoopsDsl } from "../../kit/src/quality-loops/dsl.js";

export function workflowLogicalNames(kitRoot: string, repoDir: string): string[] {
  const catalog = loadQualityLoopCatalog(kitRoot);
  const dsl = loadLoopsDsl(repoDir);
  return planCursorAutomationsFromDsl(dsl, catalog, kitRoot).map((item) => cursorWorkflowArgs(item).logicalName);
}

export function providerTriggers(
  triggers: CursorWorkflowArgs["triggers"]
): Array<
  | { cron: { schedule: string } }
  | { gitPullRequest: { repos: string[]; prAction: string } }
  | { gitCiCompleted: { repos: string[]; condition: string; branch: string } }
  | { webhook: Record<string, never> }
> {
  return triggers.map((trigger) => {
    if ("cron" in trigger) {
      return { cron: { schedule: trigger.cron.schedule } };
    }
    if ("gitCiCompleted" in trigger) {
      return {
        gitCiCompleted: {
          repos: [...trigger.gitCiCompleted.repos],
          condition: trigger.gitCiCompleted.condition,
          branch: trigger.gitCiCompleted.branch
        }
      };
    }
    if ("gitPullRequest" in trigger) {
      return {
        gitPullRequest: {
          repos: [...trigger.gitPullRequest.repos],
          prAction: trigger.gitPullRequest.prAction
        }
      };
    }
    if ("webhook" in trigger) {
      return { webhook: {} };
    }
    const exhaustive: never = trigger;
    throw new Error(`unsupported trigger: ${JSON.stringify(exhaustive)}`);
  });
}

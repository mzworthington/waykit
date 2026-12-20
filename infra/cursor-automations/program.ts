import {
  cursorWorkflowArgs,
  planCursorAutomations,
  WORKSPACE_REPOS,
  type CursorWorkflowArgs
} from "../../kit/src/quality-loops/cursorFleet.js";

export function workflowLogicalNames(kitRoot: string): string[] {
  return planCursorAutomations(WORKSPACE_REPOS, kitRoot).map((item) => cursorWorkflowArgs(item).logicalName);
}

export function providerTriggers(
  triggers: CursorWorkflowArgs["triggers"]
): Array<
  | { cron: { schedule: string } }
  | { gitPullRequest: { repos: string[]; prAction: string } }
  | { gitCiCompleted: { repos: string[]; condition: string; branch: string } }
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
    const exhaustive: never = trigger;
    throw new Error(`unsupported trigger: ${JSON.stringify(exhaustive)}`);
  });
}

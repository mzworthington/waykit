import {
  automationPrompt,
  loadPromptLibrary,
  loadQualityLoopCatalog,
  type LoopRepo,
  type QualityLoopAutomation,
  type QualityLoopCatalog
} from './catalog.js';
import type { LoopsDsl, LoopsDslLoop } from './dsl.js';

export type WorkspaceRepo = {
  name: string;
  slug: string;
};

export const WORKSPACE_REPOS: readonly WorkspaceRepo[] = [
  { name: 'archlens', slug: 'mzworthington/archlens' },
  { name: 'RoMini', slug: 'mzworthington/RoMini' },
  { name: 'waykit', slug: 'mzworthington/waykit' },
  { name: 'steerco', slug: 'mzworthington/steerco' },
  { name: 'mzworthington', slug: 'mzworthington/mzworthington' },
  { name: 'react-cloudflare-template', slug: 'mzworthington/react-cloudflare-template' },
  { name: 'edge-dns', slug: 'mzworthington/edge-dns' },
  { name: 'gpio-build-monitor', slug: 'mzworthington/gpio-build-monitor' },
  { name: 'dotfiles', slug: 'mzworthington/dotfiles' },
  { name: 'ticker', slug: 'mzworthington/ticker' },
  { name: 'yusur', slug: 'mzworthington/yusur' }
];

export type CursorWorkflowPlan = {
  id: string;
  catalogId: string;
  name: string;
  prompt: string;
  cron?: string;
  gitRepo?: string;
  pullRequestRepos?: readonly string[];
  ciRepos?: readonly string[];
  webhook?: boolean;
  mcpServers: readonly string[];
  opensPr: boolean;
  model: string;
};

export type CursorWorkflowArgs = {
  logicalName: string;
  name: string;
  prompt: string;
  enabled: boolean;
  memoryEnabled: boolean;
  gitRepo?: string;
  model: string;
  disabledDefaultTools?: readonly string[];
  triggers: readonly (
    | { cron: { schedule: string } }
    | { gitPullRequest: { repos: readonly string[]; prAction: 'opened' } }
    | { gitCiCompleted: { repos: readonly string[]; condition: 'failure'; branch: 'main' } }
    | { webhook: Record<string, never> }
  )[];
  actions: readonly ({ mcp: { server: string } } | { gitPr: Record<string, never> })[];
};

export function fleetLogicalName(catalogId: string, repo: WorkspaceRepo | undefined, scope: LoopRepo): string {
  switch (scope) {
    case 'none':
      return catalogId;
    case 'single':
    case 'environment':
      if (!repo) {
        throw new Error(`quality-loop ${catalogId} needs a repository`);
      }
      return `${catalogId}-${repo.name}`;
    default: {
      const exhaustive: never = scope;
      throw new Error(`unsupported loop repo scope: ${String(exhaustive)}`);
    }
  }
}

export function cursorWorkflowArgs(plan: CursorWorkflowPlan): CursorWorkflowArgs {
  const triggers: CursorWorkflowArgs['triggers'][number][] = [];
  if (plan.webhook) {
    triggers.push({ webhook: {} });
  }
  if (plan.ciRepos) {
    triggers.push({
      gitCiCompleted: {
        repos: plan.ciRepos,
        condition: 'failure',
        branch: 'main'
      }
    });
  }
  if (plan.pullRequestRepos) {
    triggers.push({
      gitPullRequest: { repos: plan.pullRequestRepos, prAction: 'opened' }
    });
  }
  if (plan.cron) {
    triggers.push({ cron: { schedule: plan.cron } });
  }
  if (triggers.length === 0) {
    throw new Error(`quality-loop ${plan.id} has no Cursor trigger`);
  }
  const actions = [
    ...plan.mcpServers.map((server) => ({ mcp: { server } })),
    ...(plan.opensPr ? [{ gitPr: {} }] : [])
  ];
  return {
    logicalName: plan.id,
    name: plan.name,
    prompt: plan.prompt,
    enabled: true,
    memoryEnabled: true,
    gitRepo: plan.gitRepo,
    model: plan.model,
    disabledDefaultTools: plan.opensPr ? undefined : ['open_git_pr'],
    triggers,
    actions
  };
}

function promptFor(catalog: QualityLoopCatalog, kitRoot: string, item: QualityLoopAutomation): string {
  const prompts = loadPromptLibrary(kitRoot);
  const skip = item.skipUnless
    ? ` Skip unless: ${item.skipUnless}. If that is not met, stop immediately without Linear.`
    : '';
  return `${automationPrompt(catalog, prompts, item)}\n\nCap: at most ${item.maxItemsPerRun} item this run, then stop.${skip}`;
}

function planFor(
  catalog: QualityLoopCatalog,
  kitRoot: string,
  item: QualityLoopAutomation,
  repo: WorkspaceRepo | undefined
): CursorWorkflowPlan {
  const id = fleetLogicalName(item.id, repo, item.repo);
  const name = repo ? `${item.name} (${repo.name})` : item.name;
  const plan: CursorWorkflowPlan = {
    id,
    catalogId: item.id,
    name,
    prompt: promptFor(catalog, kitRoot, item),
    mcpServers: item.mcp,
    opensPr: item.opensPr,
    model: item.model
  };
  if (item.id === 'vendor-pr') {
    if (!repo) {
      throw new Error(`quality-loop ${item.id} needs a repository`);
    }
    plan.pullRequestRepos = [repo.slug];
    plan.webhook = true;
    plan.gitRepo = `github.com/${repo.slug}`;
    if (item.cron) {
      plan.cron = item.cron;
    }
    return plan;
  }
  if (item.cron) {
    plan.cron = item.cron;
    if (repo) {
      plan.gitRepo = `github.com/${repo.slug}`;
    }
    return plan;
  }
  if (!repo) {
    throw new Error(`quality-loop ${item.id} has no cron and no repository`);
  }
  switch (item.id) {
    case 'failed-check':
      plan.ciRepos = [repo.slug];
      return plan;
    default:
      throw new Error(`quality-loop ${item.id} has no Pulumi trigger mapping`);
  }
}

export function planCursorAutomations(
  repos: readonly WorkspaceRepo[],
  kitRoot: string
): CursorWorkflowPlan[] {
  const catalog = loadQualityLoopCatalog(kitRoot);
  const shared = catalog.automations
    .filter((item) => item.repo === 'none')
    .map((item) => planFor(catalog, kitRoot, item, undefined));
  const perRepo = repos.flatMap((repo) =>
    catalog.automations
      .filter((item) => item.repo !== 'none')
      .map((item) => planFor(catalog, kitRoot, item, repo))
  );
  return [...shared, ...perRepo];
}

function catalogItemForPrompt(catalog: QualityLoopCatalog, loop: LoopsDslLoop): QualityLoopAutomation {
  const item = catalog.automations.find((entry) => entry.id === loop.prompt || entry.id === loop.id);
  if (!item) {
    throw new Error(`missing quality-loop prompt: ${loop.prompt}`);
  }
  return item;
}

function planFromDslLoop(
  catalog: QualityLoopCatalog,
  kitRoot: string,
  dsl: LoopsDsl,
  loop: LoopsDslLoop
): CursorWorkflowPlan {
  if (loop.provider !== 'grok-build' && loop.provider !== 'cursor') {
    throw new Error(`quality-loop ${loop.id} provider ${loop.provider} has no Grok Build adapter`);
  }
  const item = catalogItemForPrompt(catalog, loop);
  const repoSlug = dsl.repo;
  const repoName = repoSlug.split('/').at(-1) ?? repoSlug;
  const plan: CursorWorkflowPlan = {
    id: loop.id,
    catalogId: item.id,
    name: loop.scope === 'fleet' ? loop.name : `${loop.name} (${repoName})`,
    prompt: promptFor(catalog, kitRoot, {
      ...item,
      maxItemsPerRun: loop.maxItemsPerRun,
      skipUnless: loop.skipUnless
    }),
    mcpServers: loop.tools,
    opensPr: loop.opensPr,
    model: loop.model
  };
  for (const trigger of loop.triggers) {
    switch (trigger.kind) {
      case 'schedule':
        plan.cron = trigger.cron;
        if (loop.scope === 'repo') {
          plan.gitRepo = `github.com/${repoSlug}`;
        }
        break;
      case 'git_ci_completed':
        plan.ciRepos = [repoSlug];
        break;
      case 'git_pull_request':
        plan.pullRequestRepos = [repoSlug];
        break;
      case 'webhook':
        plan.webhook = true;
        plan.gitRepo = `github.com/${repoSlug}`;
        break;
      default: {
        const exhaustive: never = trigger;
        throw new Error(`unsupported trigger: ${JSON.stringify(exhaustive)}`);
      }
    }
  }
  return plan;
}

export function planCursorAutomationsFromDsl(
  dsl: LoopsDsl,
  catalog: QualityLoopCatalog,
  kitRoot: string
): CursorWorkflowPlan[] {
  return dsl.loops.map((loop) => planFromDslLoop(catalog, kitRoot, dsl, loop));
}

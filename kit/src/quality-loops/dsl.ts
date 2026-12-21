import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';
import type { QualityLoopAutomation, QualityLoopCatalog } from './catalog.js';

export const LOOPS_DSL_REL = '.waykit/loops.yaml';
export const FLEET_OWNER_REPO = 'mzworthington/mzworthington';

export const LOOP_PROVIDERS = ['grok-build', 'cursor', 'claude', 'copilot', 'antigravity'] as const;
export type LoopProvider = (typeof LOOP_PROVIDERS)[number];

export const LOOP_SCOPES = ['repo', 'fleet'] as const;
export type LoopScope = (typeof LOOP_SCOPES)[number];

export const LOOP_TRIGGER_KINDS = ['schedule', 'git_ci_completed', 'git_pull_request', 'webhook'] as const;
export type LoopTriggerKind = (typeof LOOP_TRIGGER_KINDS)[number];

export type LoopTrigger =
  | { kind: 'schedule'; cron: string }
  | { kind: 'git_ci_completed'; condition: 'failure'; branch: 'main' }
  | { kind: 'git_pull_request'; prAction: 'opened' }
  | { kind: 'webhook' };

export type LoopsDslDefaults = {
  provider: LoopProvider;
  model: string;
  maxItemsPerRun: number;
};

export type LoopsDslLoop = {
  id: string;
  name: string;
  provider: LoopProvider;
  model: string;
  scope: LoopScope;
  trigger: LoopTrigger;
  triggers: readonly LoopTrigger[];
  tools: readonly string[];
  opensPr: boolean;
  maxItemsPerRun: number;
  skipUnless?: string;
  prompt: string;
};

export type LoopsDsl = {
  version: 1;
  repo: string;
  defaults: LoopsDslDefaults;
  loops: readonly LoopsDslLoop[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function stringField(record: Record<string, unknown>, key: string, label: string): string {
  const value = record[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${label} ${key} must be a non-empty string`);
  }
  return value.trim();
}

function optionalString(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`loops DSL ${key} must be a non-empty string`);
  }
  return value.trim();
}

function isProvider(value: string): value is LoopProvider {
  return (LOOP_PROVIDERS as readonly string[]).includes(value);
}

function canonicalProvider(value: LoopProvider): LoopProvider {
  return value === 'cursor' ? 'grok-build' : value;
}

function isScope(value: string): value is LoopScope {
  return (LOOP_SCOPES as readonly string[]).includes(value);
}

function isTriggerKind(value: string): value is LoopTriggerKind {
  return (LOOP_TRIGGER_KINDS as readonly string[]).includes(value);
}

function parseTrigger(value: unknown, index: number): LoopTrigger {
  if (!isRecord(value)) {
    throw new Error(`loops DSL loops[${index}].trigger must be a mapping`);
  }
  const kind = stringField(value, 'kind', `loops DSL loops[${index}].trigger`);
  if (!isTriggerKind(kind)) {
    throw new Error(
      `loops DSL loops[${index}].trigger.kind must be schedule|git_ci_completed|git_pull_request|webhook`
    );
  }
  switch (kind) {
    case 'schedule':
      return { kind, cron: stringField(value, 'cron', `loops DSL loops[${index}].trigger`) };
    case 'git_ci_completed': {
      const condition = value.condition === undefined ? 'failure' : stringField(value, 'condition', `loops DSL loops[${index}].trigger`);
      const branch = value.branch === undefined ? 'main' : stringField(value, 'branch', `loops DSL loops[${index}].trigger`);
      if (condition !== 'failure' || branch !== 'main') {
        throw new Error(`loops DSL loops[${index}].trigger git_ci_completed supports condition failure and branch main`);
      }
      return { kind, condition, branch };
    }
    case 'git_pull_request': {
      const prAction = value.pr_action === undefined ? 'opened' : stringField(value, 'pr_action', `loops DSL loops[${index}].trigger`);
      if (prAction !== 'opened') {
        throw new Error(`loops DSL loops[${index}].trigger git_pull_request supports pr_action opened`);
      }
      return { kind, prAction };
    }
    case 'webhook':
      return { kind };
    default: {
      const exhaustive: never = kind;
      throw new Error(`unsupported trigger kind: ${String(exhaustive)}`);
    }
  }
}

function parseTriggers(value: Record<string, unknown>, index: number): LoopTrigger[] {
  if (value.triggers !== undefined) {
    if (!Array.isArray(value.triggers) || value.triggers.length === 0) {
      throw new Error(`loops DSL loops[${index}].triggers must be a non-empty list`);
    }
    return value.triggers.map((item, triggerIndex) => parseTrigger(item, index));
  }
  return [parseTrigger(value.trigger, index)];
}

function parseLoop(
  value: unknown,
  index: number,
  defaults: LoopsDslDefaults
): LoopsDslLoop {
  if (!isRecord(value)) {
    throw new Error(`loops DSL loops[${index}] must be a mapping`);
  }
  const providerRaw = optionalString(value, 'provider') ?? defaults.provider;
  if (!isProvider(providerRaw)) {
    throw new Error(`loops DSL loops[${index}].provider must be grok-build|claude|copilot|antigravity`);
  }
  const scopeRaw = optionalString(value, 'scope') ?? 'repo';
  if (!isScope(scopeRaw)) {
    throw new Error(`loops DSL loops[${index}].scope must be repo|fleet`);
  }
  if (typeof value.opens_pr !== 'boolean' && value.opens_pr !== undefined) {
    throw new Error(`loops DSL loops[${index}].opens_pr must be a boolean`);
  }
  const tools = value.tools;
  if (!Array.isArray(tools) || tools.some((item) => typeof item !== 'string')) {
    throw new Error(`loops DSL loops[${index}].tools must be a string list`);
  }
  const maxItems =
    value.max_items_per_run === undefined || value.max_items_per_run === null
      ? defaults.maxItemsPerRun
      : value.max_items_per_run;
  if (typeof maxItems !== 'number' || !Number.isInteger(maxItems) || maxItems < 1) {
    throw new Error(`loops DSL loops[${index}].max_items_per_run must be a positive integer`);
  }
  const triggers = parseTriggers(value, index);
  const trigger = triggers[0];
  if (!trigger) {
    throw new Error(`loops DSL loops[${index}] needs a trigger`);
  }
  return {
    id: stringField(value, 'id', `loops DSL loops[${index}]`),
    name: stringField(value, 'name', `loops DSL loops[${index}]`),
    provider: canonicalProvider(providerRaw),
    model: optionalString(value, 'model') ?? defaults.model,
    scope: scopeRaw,
    trigger,
    triggers,
    tools,
    opensPr: value.opens_pr === true,
    maxItemsPerRun: maxItems,
    skipUnless: optionalString(value, 'skip_unless'),
    prompt: stringField(value, 'prompt', `loops DSL loops[${index}]`)
  };
}

export function parseLoopsDsl(raw: string): LoopsDsl {
  const parsed = parseYaml(raw);
  if (!isRecord(parsed)) {
    throw new Error('loops DSL must be a mapping');
  }
  if (parsed.version !== 1) {
    throw new Error('loops DSL version must be 1');
  }
  if (!isRecord(parsed.defaults)) {
    throw new Error('loops DSL defaults must be a mapping');
  }
  const provider = stringField(parsed.defaults, 'provider', 'loops DSL defaults');
  if (!isProvider(provider)) {
    throw new Error('loops DSL defaults.provider must be grok-build|claude|copilot|antigravity');
  }
  const maxItems =
    parsed.defaults.max_items_per_run === undefined || parsed.defaults.max_items_per_run === null
      ? 1
      : parsed.defaults.max_items_per_run;
  if (typeof maxItems !== 'number' || !Number.isInteger(maxItems) || maxItems < 1) {
    throw new Error('loops DSL defaults.max_items_per_run must be a positive integer');
  }
  const defaults: LoopsDslDefaults = {
    provider: canonicalProvider(provider),
    model: stringField(parsed.defaults, 'model', 'loops DSL defaults'),
    maxItemsPerRun: maxItems
  };
  if (!Array.isArray(parsed.loops) || parsed.loops.length === 0) {
    throw new Error('loops DSL loops must be a non-empty list');
  }
  return {
    version: 1,
    repo: stringField(parsed, 'repo', 'loops DSL'),
    defaults,
    loops: parsed.loops.map((item, index) => parseLoop(item, index, defaults))
  };
}

export function loadLoopsDsl(targetDir: string): LoopsDsl {
  const filePath = path.join(targetDir, LOOPS_DSL_REL);
  return parseLoopsDsl(fs.readFileSync(filePath, 'utf8'));
}

export function loopsDslPresent(targetDir: string): boolean {
  return fs.existsSync(path.join(targetDir, LOOPS_DSL_REL));
}

function triggersFromCatalog(item: QualityLoopAutomation): LoopTrigger[] {
  if (item.id === 'vendor-pr') {
    const triggers: LoopTrigger[] = [
      { kind: 'webhook' },
      { kind: 'git_pull_request', prAction: 'opened' }
    ];
    if (item.cron) {
      triggers.push({ kind: 'schedule', cron: item.cron });
    }
    return triggers;
  }
  if (item.cron) {
    return [{ kind: 'schedule', cron: item.cron }];
  }
  switch (item.id) {
    case 'failed-check':
      return [{ kind: 'git_ci_completed', condition: 'failure', branch: 'main' }];
    default:
      throw new Error(`quality-loop ${item.id} has no trigger mapping`);
  }
}

function triggerFromCatalog(item: QualityLoopAutomation): LoopTrigger {
  const trigger = triggersFromCatalog(item)[0];
  if (!trigger) {
    throw new Error(`quality-loop ${item.id} has no trigger mapping`);
  }
  return trigger;
}

function renderTrigger(trigger: LoopTrigger): Record<string, unknown> {
  switch (trigger.kind) {
    case 'schedule':
      return { kind: 'schedule', cron: trigger.cron };
    case 'git_ci_completed':
      return { kind: 'git_ci_completed', condition: trigger.condition, branch: trigger.branch };
    case 'git_pull_request':
      return { kind: 'git_pull_request', pr_action: trigger.prAction };
    case 'webhook':
      return { kind: 'webhook' };
    default: {
      const exhaustive: never = trigger;
      throw new Error(`unsupported trigger: ${JSON.stringify(exhaustive)}`);
    }
  }
}

function includeCatalogLoop(item: QualityLoopAutomation, repo: string): boolean {
  if (item.repo === 'none') {
    return repo === FLEET_OWNER_REPO;
  }
  return true;
}

export function renderLoopsDsl(catalog: QualityLoopCatalog, repo: string): string {
  const loops = catalog.automations.filter((item) => includeCatalogLoop(item, repo)).map((item) => {
    const triggers = triggersFromCatalog(item);
    const row: Record<string, unknown> = {
      id: item.id,
      name: item.name,
      provider: 'grok-build',
      tools: [...item.mcp],
      opens_pr: item.opensPr,
      prompt: item.id
    };
    if (triggers.length === 1 && triggers[0]) {
      row.trigger = renderTrigger(triggers[0]);
    } else {
      row.triggers = triggers.map((trigger) => renderTrigger(trigger));
    }
    if (item.repo === 'none') {
      row.scope = 'fleet';
    }
    if (item.model !== 'composer-2.5') {
      row.model = item.model;
    }
    if (item.skipUnless) {
      row.skip_unless = item.skipUnless;
    }
    if (item.maxItemsPerRun !== 1) {
      row.max_items_per_run = item.maxItemsPerRun;
    }
    triggerFromCatalog(item);
    return row;
  });
  return stringifyYaml({
    version: 1,
    repo,
    defaults: {
      provider: 'grok-build',
      model: 'composer-2.5',
      max_items_per_run: 1
    },
    loops
  });
}

import fs from 'node:fs';
import path from 'node:path';

const HOOK_COMMAND = '.cursor/hooks/waykit-host-hooks.sh';

const HOOK_SCRIPT = `#!/usr/bin/env bash
set -euo pipefail
if [[ -x "$HOME/.agents/bin/kit" ]]; then
  exec "$HOME/.agents/bin/kit" hooks
fi
if command -v wk >/dev/null 2>&1; then
  exec wk hooks
fi
printf '%s\\n' '{"permission":"allow","additional_context":"Waykit host hooks skipped: wk not on PATH"}'
`;

export interface InstallHostHooksResult {
  cursorHooks: string;
  hookScript: string;
  claudeSettings: string;
  withTelemetry: boolean;
}

export interface InstallHostHooksOptions {
  cursorDir?: string;
  claudeDir?: string;
  withTelemetry?: boolean;
}

/**
 * Opt-in PostToolUse format + Stop verify nudges (+ optional skill telemetry).
 * Composes with TDD Guard: never removes or replaces tdd-guard entries.
 */
export function installHostHooks(
  targetDir: string,
  options: InstallHostHooksOptions = {}
): InstallHostHooksResult {
  const withTelemetry = options.withTelemetry === true;
  const cursorDir = options.cursorDir ?? path.join(targetDir, '.cursor');
  const hooksDir = path.join(cursorDir, 'hooks');
  fs.mkdirSync(hooksDir, { recursive: true });

  const hookScript = path.join(hooksDir, 'waykit-host-hooks.sh');
  fs.writeFileSync(hookScript, HOOK_SCRIPT, { mode: 0o755 });

  const cursorHooksPath = path.join(cursorDir, 'hooks.json');
  const cursorConfig = mergeCursorHooks(readJson(cursorHooksPath), withTelemetry);
  fs.writeFileSync(cursorHooksPath, `${JSON.stringify(cursorConfig, null, 2)}\n`, 'utf8');

  const claudeDir = options.claudeDir ?? path.join(targetDir, '.claude');
  fs.mkdirSync(claudeDir, { recursive: true });
  const claudePath = path.join(claudeDir, 'settings.json');
  const claudeConfig = mergeClaudeHooks(readJson(claudePath), withTelemetry);
  fs.writeFileSync(claudePath, `${JSON.stringify(claudeConfig, null, 2)}\n`, 'utf8');

  return {
    cursorHooks: cursorHooksPath,
    hookScript,
    claudeSettings: claudePath,
    withTelemetry
  };
}

function waykitHostEntry(): { command: string } {
  return { command: HOOK_COMMAND };
}

function mergeCursorHooks(
  existing: Record<string, unknown>,
  withTelemetry: boolean
): Record<string, unknown> {
  const hooks = asObject(existing.hooks);
  const entry = waykitHostEntry();
  const next: Record<string, unknown> = {
    ...hooks,
    afterFileEdit: upsertCursorList(hooks.afterFileEdit, entry),
    postToolUse: upsertCursorList(hooks.postToolUse, {
      ...entry,
      matcher: 'Write|StrReplace|Edit|MultiEdit|EditNotebook'
    }),
    stop: upsertCursorList(hooks.stop, { ...entry, loop_limit: 1 })
  };
  if (withTelemetry) {
    next.preToolUse = upsertCursorList(hooks.preToolUse, {
      ...entry,
      matcher: 'Skill|Task'
    });
  }
  return {
    ...existing,
    version: existing.version ?? 1,
    hooks: next
  };
}

function mergeClaudeHooks(
  existing: Record<string, unknown>,
  withTelemetry: boolean
): Record<string, unknown> {
  const hooks = asObject(existing.hooks);
  const commandHook = { type: 'command', command: 'wk hooks' };
  const next: Record<string, unknown> = {
    ...hooks,
    PostToolUse: upsertClaudeList(hooks.PostToolUse, {
      matcher: 'Write|Edit|MultiEdit',
      hooks: [commandHook]
    }),
    Stop: upsertClaudeList(hooks.Stop, { hooks: [commandHook] })
  };
  if (withTelemetry) {
    next.PreToolUse = upsertClaudeList(hooks.PreToolUse, {
      matcher: 'Skill',
      hooks: [commandHook]
    });
  }
  return {
    ...existing,
    hooks: next
  };
}

function isWaykitHostCommand(command: unknown): boolean {
  return (
    typeof command === 'string' &&
    (command.includes('waykit-host-hooks') || /(^|[\s/])wk hooks\b/.test(command) || command.endsWith(' hooks'))
  );
}

function upsertCursorList(
  value: unknown,
  entry: { command: string; matcher?: string; loop_limit?: number }
): unknown[] {
  const list = Array.isArray(value) ? [...value] : [];
  if (list.some((item) => asObject(item).command === entry.command)) return list;
  list.push(entry);
  return list;
}

function upsertClaudeList(value: unknown, entry: Record<string, unknown>): unknown[] {
  const list = Array.isArray(value) ? [...value] : [];
  const serialized = JSON.stringify(entry);
  if (list.some((item) => JSON.stringify(item) === serialized)) return list;
  if (
    list.some((item) => {
      const hooks = asObject(item).hooks;
      const commands = Array.isArray(hooks) ? hooks : [];
      return commands.some((hook) => isWaykitHostCommand(asObject(hook).command));
    })
  ) {
    return list;
  }
  list.push(entry);
  return list;
}

function readJson(filePath: string): Record<string, unknown> {
  if (!fs.existsSync(filePath)) return {};
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

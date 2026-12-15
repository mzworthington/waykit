import fs from 'node:fs';
import path from 'node:path';

const HOOK_COMMAND = '.cursor/hooks/waykit-tdd-guard.sh';

const HOOK_SCRIPT = `#!/usr/bin/env bash
set -euo pipefail
if [[ -x "$HOME/.agents/bin/kit" ]]; then
  exec "$HOME/.agents/bin/kit" tdd-guard
fi
if command -v wk >/dev/null 2>&1; then
  exec wk tdd-guard
fi
printf '%s\\n' '{"permission":"allow","additional_context":"Waykit TDD Guard skipped: wk not on PATH"}'
`;

export interface InstallTddGuardHooksResult {
  cursorHooks: string;
  hookScript: string;
  claudeSettings: string;
}

export interface InstallTddGuardHooksOptions {
  cursorDir?: string;
  claudeDir?: string;
}

export function installTddGuardHooks(
  targetDir: string,
  options: InstallTddGuardHooksOptions = {}
): InstallTddGuardHooksResult {
  const cursorDir = options.cursorDir ?? path.join(targetDir, '.cursor');
  const hooksDir = path.join(cursorDir, 'hooks');
  fs.mkdirSync(hooksDir, { recursive: true });

  const hookScript = path.join(hooksDir, 'waykit-tdd-guard.sh');
  fs.writeFileSync(hookScript, HOOK_SCRIPT, { mode: 0o755 });

  const cursorHooksPath = path.join(cursorDir, 'hooks.json');
  const cursorConfig = mergeCursorHooks(readJson(cursorHooksPath));
  fs.writeFileSync(cursorHooksPath, `${JSON.stringify(cursorConfig, null, 2)}\n`, 'utf8');

  const claudeDir = options.claudeDir ?? path.join(targetDir, '.claude');
  fs.mkdirSync(claudeDir, { recursive: true });
  const claudePath = path.join(claudeDir, 'settings.json');
  const claudeConfig = mergeClaudeHooks(readJson(claudePath));
  fs.writeFileSync(claudePath, `${JSON.stringify(claudeConfig, null, 2)}\n`, 'utf8');

  return { cursorHooks: cursorHooksPath, hookScript, claudeSettings: claudePath };
}

function waykitHookEntry(): { command: string; matcher?: string } {
  return { command: HOOK_COMMAND };
}

function mergeCursorHooks(existing: Record<string, unknown>): Record<string, unknown> {
  const hooks = asObject(existing.hooks);
  const { sessionStart, beforeSubmitPrompt, ...rest } = hooks;
  const entry = waykitHookEntry();
  const next: Record<string, unknown> = {
    ...rest,
    preToolUse: upsertCursorList(hooks.preToolUse, { ...entry, matcher: 'Write|StrReplace|Delete|EditNotebook|Shell' }),
    beforeShellExecution: upsertCursorList(hooks.beforeShellExecution, entry),
    afterShellExecution: upsertCursorList(hooks.afterShellExecution, entry),
    postToolUse: upsertCursorList(hooks.postToolUse, { ...entry, matcher: 'Shell' }),
    stop: upsertCursorList(hooks.stop, { ...entry, loop_limit: 1 })
  };
  const keptSession = dropWaykitCursorHooks(sessionStart);
  const keptPrompt = dropWaykitCursorHooks(beforeSubmitPrompt);
  if (keptSession) next.sessionStart = keptSession;
  if (keptPrompt) next.beforeSubmitPrompt = keptPrompt;
  return {
    ...existing,
    version: existing.version ?? 1,
    hooks: next
  };
}

function mergeClaudeHooks(existing: Record<string, unknown>): Record<string, unknown> {
  const hooks = asObject(existing.hooks);
  const { UserPromptSubmit, SessionStart, ...rest } = hooks;
  const commandHook = { type: 'command', command: 'wk tdd-guard' };
  const next: Record<string, unknown> = {
    ...rest,
    PreToolUse: upsertClaudeList(hooks.PreToolUse, {
      matcher: 'Write|Edit|MultiEdit|TodoWrite|Bash',
      hooks: [commandHook]
    }),
    Stop: upsertClaudeList(hooks.Stop, { hooks: [commandHook] })
  };
  const keptPrompt = dropWaykitClaudeGroups(UserPromptSubmit);
  const keptSession = dropWaykitClaudeGroups(SessionStart);
  if (keptPrompt) next.UserPromptSubmit = keptPrompt;
  if (keptSession) next.SessionStart = keptSession;
  return {
    ...existing,
    hooks: next
  };
}

function isWaykitGuardCommand(command: unknown): boolean {
  return typeof command === 'string' && command.includes('tdd-guard');
}

function dropWaykitCursorHooks(value: unknown): unknown[] | undefined {
  const list = Array.isArray(value) ? value : [];
  const kept = list.filter((item) => !isWaykitGuardCommand(asObject(item).command));
  return kept.length > 0 ? kept : undefined;
}

function dropWaykitClaudeGroups(value: unknown): unknown[] | undefined {
  const list = Array.isArray(value) ? value : [];
  const kept = list.filter((item) => {
    const hooks = asObject(item).hooks;
    const commands = Array.isArray(hooks) ? hooks : [];
    return !commands.some((hook) => isWaykitGuardCommand(asObject(hook).command));
  });
  return kept.length > 0 ? kept : undefined;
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
  if (list.some((item) => JSON.stringify(item).includes('tdd-guard'))) return list;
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

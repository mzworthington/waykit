export type OptInHost = 'cursor' | 'claude';

export type OptInHookEvent =
  | { kind: 'format'; host: OptInHost; path: string; cwd?: string }
  | { kind: 'stop'; host: OptInHost; loopCount: number }
  | { kind: 'skill'; host: OptInHost; skillId: string }
  | { kind: 'ignore'; host: OptInHost };

interface LooseHook {
  hook_event_name?: string;
  tool_name?: string;
  tool_input?: Record<string, unknown>;
  cwd?: string;
  loop_count?: number;
}

export function parseOptInEvent(raw: string): OptInHookEvent {
  let body: LooseHook;
  try {
    body = JSON.parse(raw) as LooseHook;
  } catch {
    return { kind: 'ignore', host: 'cursor' };
  }

  const eventName = body.hook_event_name ?? '';
  const host = hookHost(eventName);

  if (eventName === 'stop' || eventName === 'Stop' || eventName === 'subagentStop') {
    const loopCount = typeof body.loop_count === 'number' && body.loop_count >= 0 ? body.loop_count : 0;
    return { kind: 'stop', host, loopCount };
  }

  const toolName = body.tool_name ?? '';
  const input = body.tool_input ?? {};

  if (
    eventName === 'afterFileEdit' ||
    eventName === 'PostToolUse' ||
    eventName === 'postToolUse' ||
    isWriteTool(toolName)
  ) {
    const filePath =
      stringField(input.path) ??
      stringField(input.file_path) ??
      stringField(input.target_notebook) ??
      firstEditedPath(input);
    if (filePath && (isWriteTool(toolName) || eventName === 'afterFileEdit' || isEditEvent(eventName))) {
      return { kind: 'format', host, path: filePath, cwd: body.cwd };
    }
  }

  const skillId = extractSkillId(toolName, input);
  if (skillId) {
    return { kind: 'skill', host, skillId };
  }

  return { kind: 'ignore', host };
}

function extractSkillId(toolName: string, input: Record<string, unknown>): string | undefined {
  if (/^Skill$/i.test(toolName) || /^skill$/i.test(toolName)) {
    return (
      sanitizeSkillId(stringField(input.skill)) ??
      sanitizeSkillId(stringField(input.skill_name)) ??
      sanitizeSkillId(stringField(input.name)) ??
      sanitizeSkillId(stringField(input.id))
    );
  }

  const nested =
    sanitizeSkillId(stringField(input.skill)) ??
    sanitizeSkillId(stringField(input.skill_name)) ??
    sanitizeSkillId(stringField(input.skillId));
  if (nested && /skill/i.test(toolName)) return nested;

  const command = stringField(input.command);
  if (command) {
    const match = command.match(/\b(agent-[a-z0-9-]+|profile-[a-z0-9-]+|lang-[a-z0-9-]+|framework-[a-z0-9-]+)\b/i);
    if (match?.[1] && /skill/i.test(toolName)) return sanitizeSkillId(match[1]);
  }

  return undefined;
}

/** Skill ids only — never paths, tokens, or free text. */
export function sanitizeSkillId(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!/^[A-Za-z][A-Za-z0-9._/-]{0,127}$/.test(trimmed)) return undefined;
  if (/[\\:]/.test(trimmed)) return undefined;
  if (/\.(env|pem|key)$/i.test(trimmed)) return undefined;
  return trimmed.slice(0, 128);
}

function isWriteTool(name: string): boolean {
  return /^(Write|StrReplace|Delete|EditNotebook|Edit|MultiEdit)$/i.test(name);
}

function isEditEvent(eventName: string): boolean {
  return eventName === 'PostToolUse' || eventName === 'postToolUse';
}

function firstEditedPath(input: Record<string, unknown>): string | undefined {
  const edited = input.edits ?? input.files;
  if (!Array.isArray(edited) || edited.length === 0) return undefined;
  const first = edited[0];
  if (typeof first === 'string') return first;
  if (first && typeof first === 'object') {
    const obj = first as Record<string, unknown>;
    return stringField(obj.path) ?? stringField(obj.file_path);
  }
  return undefined;
}

function hookHost(eventName: string): OptInHost {
  const first = eventName[0];
  if (first && first === first.toUpperCase() && first !== first.toLowerCase()) return 'claude';
  return 'cursor';
}

function stringField(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

export function eventNameOf(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as { hook_event_name?: string };
    return parsed.hook_event_name ?? 'preToolUse';
  } catch {
    return 'preToolUse';
  }
}

export function projectRootOf(raw: string, fallback: string): string {
  try {
    const parsed = JSON.parse(raw) as { cwd?: string; workspace_roots?: string[] };
    if (typeof parsed.cwd === 'string' && parsed.cwd.length > 0) return parsed.cwd;
    const root = parsed.workspace_roots?.[0];
    if (typeof root === 'string' && root.length > 0) return root;
  } catch {
    /* use fallback */
  }
  return fallback;
}

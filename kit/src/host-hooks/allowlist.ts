import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Starter Claude allowlist — safe read/edit patterns; never `dangerously-skip-permissions`. */
export const SAFE_STARTER_ALLOWLIST = [
  'Edit(*)',
  'Write(*)',
  'NotebookEdit(*)',
  'Bash(git status*)',
  'Bash(git diff*)',
  'Bash(git log*)',
  'Bash(git branch*)',
  'Bash(pnpm test*)',
  'Bash(pnpm wk *)',
  'Bash(npm test*)',
  'Bash(node --test*)',
  'Bash(wk *)',
  'WebSearch',
  'WebFetch(domain:raw.githubusercontent.com)',
  'WebFetch(domain:docs.anthropic.com)',
  'WebFetch(domain:code.claude.com)'
] as const;

export const SAFE_STARTER_ASK = [
  'Bash(rm *)',
  'Bash(sudo *)',
  'Bash(chmod *)',
  'Bash(chown *)',
  'Bash(curl *)',
  'Bash(wget *)',
  'Bash(docker *)',
  'Bash(kubectl *)'
] as const;

export interface AllowlistSuggestion {
  allow: string[];
  ask: string[];
  source: 'session-history' | 'starter';
  sessionFilesScanned: number;
  notes: string[];
}

export interface ApplyAllowlistResult {
  path: string;
  local: boolean;
  allowCount: number;
}

export interface SuggestAllowlistOptions {
  homeDir?: string;
  projectRoot?: string;
  maxSessions?: number;
}

/**
 * Grow a Claude permission allowlist from recent session history when present,
 * otherwise return the safe starter set. Never recommends skip-permissions.
 */
export function suggestClaudeAllowlist(options: SuggestAllowlistOptions = {}): AllowlistSuggestion {
  const home = options.homeDir ?? os.homedir();
  const projectRoot = options.projectRoot ?? process.cwd();
  const maxSessions = options.maxSessions ?? 20;
  const notes: string[] = [
    'Prefer /permissions wildcards and auto mode over --dangerously-skip-permissions.',
    'Use sandbox / auto mode for long runs; keep destructive Bash patterns in ask.'
  ];

  const fromHistory = scanSessionHistory(home, projectRoot, maxSessions);
  if (fromHistory.allow.length > 0) {
    return {
      allow: uniqueSorted([...SAFE_STARTER_ALLOWLIST, ...fromHistory.allow]),
      ask: uniqueSorted([...SAFE_STARTER_ASK, ...fromHistory.ask]),
      source: 'session-history',
      sessionFilesScanned: fromHistory.filesScanned,
      notes: [
        ...notes,
        `Scanned ${fromHistory.filesScanned} Claude session file(s) under ~/.claude/projects.`
      ]
    };
  }

  return {
    allow: [...SAFE_STARTER_ALLOWLIST],
    ask: [...SAFE_STARTER_ASK],
    source: 'starter',
    sessionFilesScanned: fromHistory.filesScanned,
    notes: [
      ...notes,
      fromHistory.filesScanned === 0
        ? 'No Claude session history found; returning the starter allowlist.'
        : 'Session history had no approved Bash/MCP patterns; returning the starter allowlist.'
    ]
  };
}

export function applyClaudeAllowlist(
  targetDir: string,
  suggestion: AllowlistSuggestion,
  options: { local?: boolean; claudeDir?: string } = {}
): ApplyAllowlistResult {
  const local = options.local !== false;
  const claudeDir = options.claudeDir ?? path.join(targetDir, '.claude');
  fs.mkdirSync(claudeDir, { recursive: true });
  const fileName = local ? 'settings.local.json' : 'settings.json';
  const filePath = path.join(claudeDir, fileName);
  const existing = readJson(filePath);
  const permissions = asObject(existing.permissions);
  const next = {
    ...existing,
    permissions: {
      ...permissions,
      allow: uniqueSorted([
        ...(Array.isArray(permissions.allow) ? permissions.allow.map(String) : []),
        ...suggestion.allow
      ]),
      ask: uniqueSorted([
        ...(Array.isArray(permissions.ask) ? permissions.ask.map(String) : []),
        ...suggestion.ask
      ]),
      deny: Array.isArray(permissions.deny) ? permissions.deny : []
    }
  };
  fs.writeFileSync(filePath, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  return { path: filePath, local, allowCount: (next.permissions.allow as string[]).length };
}

function scanSessionHistory(
  homeDir: string,
  projectRoot: string,
  maxSessions: number
): { allow: string[]; ask: string[]; filesScanned: number } {
  const projectsRoot = path.join(homeDir, '.claude', 'projects');
  if (!fs.existsSync(projectsRoot)) return { allow: [], ask: [], filesScanned: 0 };

  const encoded = encodeClaudeProjectPath(projectRoot);
  const candidates = [
    path.join(projectsRoot, encoded),
    ...fs
      .readdirSync(projectsRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => path.join(projectsRoot, d.name))
  ];

  const allow = new Set<string>();
  const ask = new Set<string>();
  let filesScanned = 0;

  for (const dir of uniqueSorted(candidates)) {
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) continue;
    const files = fs
      .readdirSync(dir)
      .filter((name) => name.endsWith('.jsonl'))
      .map((name) => path.join(dir, name))
      .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)
      .slice(0, maxSessions);

    for (const file of files) {
      filesScanned += 1;
      harvestAllowEntries(fs.readFileSync(file, 'utf8'), allow, ask);
    }
    if (allow.size > 0) break;
  }

  return { allow: [...allow], ask: [...ask], filesScanned };
}

function harvestAllowEntries(content: string, allow: Set<string>, ask: Set<string>): void {
  for (const line of content.split('\n')) {
    if (!line.trim()) continue;
    let row: Record<string, unknown>;
    try {
      row = JSON.parse(line) as Record<string, unknown>;
    } catch {
      continue;
    }
    const toolName = stringField(row.toolName) ?? stringField(row.tool_name);
    const command =
      stringField(asObject(row.toolInput).command) ??
      stringField(asObject(row.tool_input).command) ??
      stringField(asObject(row.input).command);
    const decision =
      stringField(row.permissionDecision) ??
      stringField(row.decision) ??
      stringField(asObject(row.permission).decision);

    if (!toolName) continue;
    if (decision && /deny|reject/i.test(decision)) {
      if (/^Bash$/i.test(toolName) && command) ask.add(bashPattern(command));
      continue;
    }
    if (decision && !/allow|approve/i.test(decision)) continue;

    if (/^Bash$/i.test(toolName) && command && isSafeBash(command)) {
      allow.add(bashPattern(command));
      continue;
    }
    if (/^mcp__/i.test(toolName) && isSafeMcp(toolName)) {
      const parts = toolName.split('__');
      const server = parts[1];
      allow.add(server ? `mcp__${server}__*` : toolName);
    }
  }
}

function bashPattern(command: string): string {
  const head = command.trim().split(/\s+/)[0] ?? 'bash';
  if (/^(git|pnpm|npm|yarn|bun|wk|node|pytest|go|cargo)$/.test(head)) {
    const second = command.trim().split(/\s+/)[1];
    if (second && !second.startsWith('-')) return `Bash(${head} ${second}*)`;
    return `Bash(${head} *)`;
  }
  return `Bash(${head} *)`;
}

function isSafeBash(command: string): boolean {
  if (/\b(rm\s+-rf|sudo|chmod\s+777|curl\s+|wget\s+|dd\s+|mkfs|kubectl\s+delete)\b/i.test(command)) {
    return false;
  }
  return /^(git|pnpm|npm|yarn|bun|wk|node|pytest|go|cargo|ls|pwd|rg|grep|find|cat|head|tail)\b/.test(
    command.trim()
  );
}

function isSafeMcp(toolName: string): boolean {
  return !/secret|password|token|credential/i.test(toolName);
}

/** Claude encodes absolute project paths by replacing `/` with `-`. */
export function encodeClaudeProjectPath(projectRoot: string): string {
  const abs = path.resolve(projectRoot);
  return abs.replace(/^\//, '').replace(/\//g, '-');
}

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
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

function stringField(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

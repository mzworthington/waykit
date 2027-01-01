import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const DEFAULT_OTEL_LOG_MAX_BYTES = 10 * 1024 * 1024;
export const DEFAULT_OTEL_LOG_KEEP = 3;

export interface RotateCursorOtelLogOptions {
  logPath?: string;
  homeDir?: string;
  maxBytes?: number;
  keep?: number;
  env?: NodeJS.ProcessEnv;
}

export interface RotateCursorOtelLogResult {
  ok: boolean;
  rotated: boolean;
  logPath: string;
  reason?: string;
}

export function defaultCursorOtelLogPath(homeDir = os.homedir()): string {
  return path.join(homeDir, '.cursor', 'hooks', 'cursor_otel_hook.log');
}

export function rotateCursorOtelLog(
  options: RotateCursorOtelLogOptions = {}
): RotateCursorOtelLogResult {
  const env = options.env ?? process.env;
  const overridePath = env.WAYKIT_CURSOR_OTEL_LOG?.trim() ?? '';
  const logPath =
    options.logPath ??
    (overridePath || defaultCursorOtelLogPath(options.homeDir));
  const maxBytes = options.maxBytes ?? parsePositiveInt(env.WAYKIT_CURSOR_OTEL_LOG_MAX_BYTES) ?? DEFAULT_OTEL_LOG_MAX_BYTES;
  const keep = options.keep ?? parsePositiveInt(env.WAYKIT_CURSOR_OTEL_LOG_KEEP) ?? DEFAULT_OTEL_LOG_KEEP;

  if (!Number.isFinite(maxBytes) || maxBytes <= 0) {
    return { ok: false, rotated: false, logPath, reason: 'maxBytes must be a positive number' };
  }
  if (!Number.isFinite(keep) || keep < 1) {
    return { ok: false, rotated: false, logPath, reason: 'keep must be at least 1' };
  }

  try {
    if (!fs.existsSync(logPath)) {
      return { ok: true, rotated: false, logPath };
    }
    const size = fs.statSync(logPath).size;
    if (size <= maxBytes) {
      return { ok: true, rotated: false, logPath };
    }

    for (const name of fs.readdirSync(path.dirname(logPath))) {
      const match = name.match(new RegExp(`^${escapeRegExp(path.basename(logPath))}\\.(\\d+)$`));
      if (!match) continue;
      const index = Number(match[1]);
      if (index >= keep) fs.unlinkSync(path.join(path.dirname(logPath), name));
    }
    for (let index = keep - 1; index >= 1; index -= 1) {
      const from = `${logPath}.${index}`;
      const to = `${logPath}.${index + 1}`;
      if (fs.existsSync(from)) fs.renameSync(from, to);
    }
    // Copy then truncate so a writer that still holds the live fd keeps appending to the live log.
    fs.copyFileSync(logPath, `${logPath}.1`);
    fs.truncateSync(logPath, 0);
    return { ok: true, rotated: true, logPath };
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : 'rotation failed';
    return { ok: false, rotated: false, logPath, reason };
  }
}

function parsePositiveInt(value: string | undefined): number | undefined {
  if (!value?.trim()) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

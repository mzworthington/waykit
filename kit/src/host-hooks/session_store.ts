import fs from 'node:fs';
import path from 'node:path';

export interface HostHooksState {
  disabled: boolean;
  telemetryDisabled?: boolean;
}

export function hostHooksDir(projectRoot: string): string {
  return path.join(projectRoot, '.waykit', 'hooks');
}

export function hostHooksStatePath(projectRoot: string): string {
  return path.join(hostHooksDir(projectRoot), 'state.json');
}

export function skillEventsPath(projectRoot: string): string {
  return path.join(hostHooksDir(projectRoot), 'skill-events.ndjson');
}

export function loadHostHooksState(projectRoot: string): HostHooksState {
  const file = hostHooksStatePath(projectRoot);
  if (!fs.existsSync(file)) return { disabled: false };
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<HostHooksState>;
    return {
      disabled: parsed.disabled === true,
      telemetryDisabled: parsed.telemetryDisabled === true
    };
  } catch {
    return { disabled: false };
  }
}

export function saveHostHooksState(projectRoot: string, state: HostHooksState): void {
  const dir = hostHooksDir(projectRoot);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(hostHooksStatePath(projectRoot), `${JSON.stringify(state, null, 2)}\n`, 'utf8');
}

export function setHostHooksDisabled(projectRoot: string, disabled: boolean): HostHooksState {
  const next = { ...loadHostHooksState(projectRoot), disabled };
  saveHostHooksState(projectRoot, next);
  return next;
}

export function setHostHooksTelemetryDisabled(
  projectRoot: string,
  telemetryDisabled: boolean
): HostHooksState {
  const next = { ...loadHostHooksState(projectRoot), telemetryDisabled };
  saveHostHooksState(projectRoot, next);
  return next;
}

export function hostHooksDisabled(projectRoot: string, env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.WAYKIT_HOST_HOOKS === '0' || env.WAYKIT_HOST_HOOKS === 'false') return true;
  return loadHostHooksState(projectRoot).disabled;
}

export function skillTelemetryDisabled(
  projectRoot: string,
  env: NodeJS.ProcessEnv = process.env
): boolean {
  if (hostHooksDisabled(projectRoot, env)) return true;
  if (env.WAYKIT_SKILL_TELEMETRY === '0' || env.WAYKIT_SKILL_TELEMETRY === 'false') return true;
  return loadHostHooksState(projectRoot).telemetryDisabled === true;
}

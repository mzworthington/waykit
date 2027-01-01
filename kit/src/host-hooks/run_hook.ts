import { spawnSync } from 'node:child_process';
import { formatHookResponse, type HookDecision } from '../tdd-guard/format_hook_response.js';
import { emitSkillInvocationEvent } from './emit_skill_event.js';
import {
  eventNameOf,
  parseOptInEvent,
  projectRootOf,
  type OptInHost
} from './parse_opt_in_event.js';
import { resolveFormatter } from './resolve_formatter.js';
import { rotateCursorOtelLog } from '../observability/rotate_cursor_otel_log.js';
import { hostHooksDisabled, skillTelemetryDisabled } from './session_store.js';

export const STOP_VERIFY_NUDGE =
  'Opt-in verify nudge: before COMPLETE, run agent-pre-commit (the repo hook, not a path-filtered test). Prefer agent-ship-verify / ship-verify when installed to prove the change in the real app, then prepare the PR. Do not commit.';

export interface RunHostHooksOptions {
  stdin: string;
  cwd: string;
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
  runFormatter?: (plan: { command: string; args: string[]; cwd: string }) => void;
}

export interface RunHostHooksResult {
  stdout: string;
  exitCode: number;
}

export function runHostHooks(options: RunHostHooksOptions): RunHostHooksResult {
  const env = options.env ?? process.env;
  const eventName = eventNameOf(options.stdin);
  const event = parseOptInEvent(options.stdin);
  const projectRoot = projectRootOf(options.stdin, options.cwd);
  const disabled = hostHooksDisabled(projectRoot, env);

  if (event.kind === 'ignore') {
    return jsonResult(event.host, eventName, { permission: 'allow' });
  }

  if (event.kind === 'format') {
    if (!disabled) {
      const plan = resolveFormatter(projectRoot, event.path);
      if (plan) {
        const runner =
          options.runFormatter ??
          ((p) => {
            spawnSync(p.command, p.args, {
              cwd: p.cwd,
              stdio: 'ignore',
              env,
              shell: false,
              timeout: 60_000
            });
          });
        try {
          runner({ command: plan.command, args: plan.args, cwd: projectRoot });
        } catch {
          /* formatter is best-effort */
        }
      }
    }
    return jsonResult(event.host, eventName, { permission: 'allow' });
  }

  if (event.kind === 'stop') {
    try {
      rotateCursorOtelLog({ env });
    } catch {
      /* rotation must never fail a Cursor turn */
    }
    const remind = !disabled && event.loopCount === 0;
    return jsonResult(event.host, eventName, {
      permission: 'allow',
      additionalContext: remind ? STOP_VERIFY_NUDGE : undefined,
      followupMessage: remind ? STOP_VERIFY_NUDGE : undefined
    });
  }

  if (event.kind === 'skill') {
    if (!skillTelemetryDisabled(projectRoot, env)) {
      emitSkillInvocationEvent(
        projectRoot,
        {
          skill_id: event.skillId,
          host: event.host,
          ts: new Date().toISOString()
        },
        { fetchImpl: options.fetchImpl, env }
      );
    }
    return jsonResult(event.host, eventName, { permission: 'allow' });
  }

  return jsonResult('cursor', eventName, { permission: 'allow' });
}

function jsonResult(host: OptInHost, eventName: string, decision: HookDecision): RunHostHooksResult {
  return {
    stdout: formatHookResponse(host, eventName, decision),
    exitCode: 0
  };
}

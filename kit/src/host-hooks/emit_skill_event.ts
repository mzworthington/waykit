import fs from 'node:fs';
import { hostHooksDir, skillEventsPath } from './session_store.js';

export interface SkillInvocationEvent {
  skill_id: string;
  host: 'cursor' | 'claude';
  ts: string;
}

/**
 * Record a skill invocation without secrets. Local NDJSON always (when enabled);
 * optional OTLP HTTP log when OTEL_EXPORTER_OTLP_ENDPOINT is set.
 */
export function emitSkillInvocationEvent(
  projectRoot: string,
  event: SkillInvocationEvent,
  options: {
    fetchImpl?: typeof fetch;
    env?: NodeJS.ProcessEnv;
  } = {}
): void {
  fs.mkdirSync(hostHooksDir(projectRoot), { recursive: true });
  fs.appendFileSync(skillEventsPath(projectRoot), `${JSON.stringify(event)}\n`, 'utf8');

  const env = options.env ?? process.env;
  const endpoint = env.OTEL_EXPORTER_OTLP_ENDPOINT?.replace(/\/$/, '');
  if (!endpoint) return;

  const body = {
    resourceLogs: [
      {
        resource: {
          attributes: [
            { key: 'service.name', value: { stringValue: 'waykit-host-hooks' } },
            { key: 'waykit.hook', value: { stringValue: 'skill-telemetry' } }
          ]
        },
        scopeLogs: [
          {
            logRecords: [
              {
                timeUnixNano: String(Date.now() * 1_000_000),
                body: { stringValue: 'waykit.skill.invocation' },
                attributes: [
                  { key: 'waykit.skill.id', value: { stringValue: event.skill_id } },
                  { key: 'waykit.host', value: { stringValue: event.host } }
                ]
              }
            ]
          }
        ]
      }
    ]
  };

  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== 'function') return;

  const headers: Record<string, string> = {
    'content-type': 'application/json'
  };
  const rawHeaders = env.OTEL_EXPORTER_OTLP_HEADERS;
  if (rawHeaders) {
    for (const part of rawHeaders.split(',')) {
      const idx = part.indexOf('=');
      if (idx <= 0) continue;
      const key = part.slice(0, idx).trim();
      const value = part.slice(idx + 1).trim();
      if (key && value) headers[key] = value;
    }
  }

  void fetchImpl(`${endpoint}/v1/logs`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body)
  }).catch(() => {
    /* best-effort; never block the agent turn */
  });
}

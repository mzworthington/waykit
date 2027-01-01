import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { resolveFormatter } from './resolve_formatter.js';
import { runHostHooks, STOP_VERIFY_NUDGE } from './run_hook.js';
import { setHostHooksDisabled, skillEventsPath } from './session_store.js';

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

describe('runHostHooks format', () => {
  it('runs the resolved formatter after an edit when enabled', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const cwd = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-host-format-'));
    fs.writeFileSync(
      path.join(cwd, 'package.json'),
      JSON.stringify({ scripts: { format: 'prettier --write' } }),
      'utf8'
    );
    fs.writeFileSync(path.join(cwd, 'pnpm-lock.yaml'), '', 'utf8');
    fs.writeFileSync(path.join(cwd, 'src.ts'), 'const x=1\n', 'utf8');

    const calls: Array<{ command: string; args: string[] }> = [];
    const result = runHostHooks({
      cwd,
      stdin: JSON.stringify({
        hook_event_name: 'afterFileEdit',
        tool_name: 'Write',
        tool_input: { path: 'src.ts', contents: 'const x=1\n' }
      }),
      runFormatter: (plan) => {
        calls.push({ command: plan.command, args: plan.args });
      }
    });
    assert.match(result.stdout, /"permission":"allow"/);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.command, 'pnpm');
    assert.deepEqual(calls[0]?.args, ['run', 'format', '--', 'src.ts']);
  });

  it('skips formatting when host hooks are disabled', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const cwd = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-host-format-off-'));
    fs.writeFileSync(
      path.join(cwd, 'package.json'),
      JSON.stringify({ scripts: { format: 'prettier --write' } }),
      'utf8'
    );
    setHostHooksDisabled(cwd, true);
    const calls: unknown[] = [];
    runHostHooks({
      cwd,
      stdin: JSON.stringify({
        hook_event_name: 'PostToolUse',
        tool_name: 'Edit',
        tool_input: { file_path: 'a.ts' }
      }),
      env: {},
      runFormatter: () => {
        calls.push(1);
      }
    });
    assert.equal(calls.length, 0);
  });
});

describe('runHostHooks stop nudge', () => {
  it('nudges agent-pre-commit and ship-verify on Stop when enabled', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const cwd = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-host-stop-'));
    const result = runHostHooks({
      cwd,
      env: { WAYKIT_CURSOR_OTEL_LOG: path.join(cwd, 'cursor_otel_hook.log') },
      stdin: JSON.stringify({ hook_event_name: 'stop', status: 'completed', loop_count: 0 })
    });
    assert.match(result.stdout, /agent-pre-commit/);
    assert.match(result.stdout, /ship-verify/);
    assert.match(result.stdout, /followup_message/);
    assert.equal(result.stdout.includes(STOP_VERIFY_NUDGE.slice(0, 20)), true);
  });

  it('rotates a large Cursor hook log on Stop without failing the turn', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const cwd = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-host-stop-rotate-'));
    const logPath = path.join(cwd, 'cursor_otel_hook.log');
    fs.writeFileSync(logPath, 'x'.repeat(64), 'utf8');
    const result = runHostHooks({
      cwd,
      env: {
        WAYKIT_CURSOR_OTEL_LOG: logPath,
        WAYKIT_CURSOR_OTEL_LOG_MAX_BYTES: '32',
        WAYKIT_CURSOR_OTEL_LOG_KEEP: '2'
      },
      stdin: JSON.stringify({ hook_event_name: 'Stop', loop_count: 0 })
    });
    assert.equal(result.exitCode, 0);
    assert.match(result.stdout, /Stop/);
    assert.equal(fs.readFileSync(logPath, 'utf8'), '');
    assert.equal(fs.readFileSync(`${logPath}.1`, 'utf8'), 'x'.repeat(64));
  });

  it('stays quiet on Stop when disabled via env', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const cwd = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-host-stop-off-'));
    const result = runHostHooks({
      cwd,
      env: {
        WAYKIT_HOST_HOOKS: '0',
        WAYKIT_CURSOR_OTEL_LOG: path.join(cwd, 'cursor_otel_hook.log')
      },
      stdin: JSON.stringify({ hook_event_name: 'Stop', loop_count: 0 })
    });
    assert.doesNotMatch(result.stdout, /ship-verify/);
  });
});

describe('runHostHooks skill telemetry', () => {
  it('records a skill id without secrets when enabled', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const cwd = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-host-skill-'));
    const otlpCalls: Array<{ url: string; body: string }> = [];
    const result = runHostHooks({
      cwd,
      env: { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318' },
      fetchImpl: ((url: string | URL, init?: RequestInit) => {
        otlpCalls.push({ url: String(url), body: String(init?.body ?? '') });
        return Promise.resolve(new Response('ok', { status: 200 }));
      }) as typeof fetch,
      stdin: JSON.stringify({
        hook_event_name: 'PreToolUse',
        tool_name: 'Skill',
        tool_input: { skill: 'agent-tdd', api_key: 'should-never-log' }
      })
    });
    assert.match(result.stdout, /"permissionDecision":"allow"|"permission":"allow"/);
    const line = fs.readFileSync(skillEventsPath(cwd), 'utf8').trim();
    const event = JSON.parse(line) as { skill_id: string };
    assert.equal(event.skill_id, 'agent-tdd');
    assert.doesNotMatch(line, /should-never-log|api_key/);
    assert.equal(otlpCalls.length, 1);
    assert.match(otlpCalls[0]?.url ?? '', /\/v1\/logs$/);
    assert.match(otlpCalls[0]?.body ?? '', /waykit\.skill\.id/);
    assert.doesNotMatch(otlpCalls[0]?.body ?? '', /should-never-log/);
  });

  it('emits nothing when skill telemetry is disabled', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const cwd = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-host-skill-off-'));
    runHostHooks({
      cwd,
      env: { WAYKIT_SKILL_TELEMETRY: '0' },
      stdin: JSON.stringify({
        hook_event_name: 'preToolUse',
        tool_name: 'Skill',
        tool_input: { name: 'agent-debug' }
      })
    });
    assert.equal(fs.existsSync(skillEventsPath(cwd)), false);
  });
});

describe('resolveFormatter', () => {
  it('prefers a package format script when present', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const cwd = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-fmt-resolve-'));
    fs.writeFileSync(
      path.join(cwd, 'package.json'),
      JSON.stringify({ scripts: { format: 'prettier --write .' } }),
      'utf8'
    );
    const plan = resolveFormatter(cwd, 'kit/src/foo.ts');
    assert.ok(plan);
    assert.equal(plan?.label, 'npm-script:format');
  });
});

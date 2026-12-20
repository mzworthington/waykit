import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { installTddGuardHooks } from './install_hooks.js';
import { runTddGuardHook } from './run_hook.js';
import { saveTddGuardState } from './session_store.js';

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

describe('runTddGuardHook', () => {
  it('keeps TDD instructions off planning prompts and sends them when source changes', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const cwd = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-tdd-prompt-'));
    const prompt = runTddGuardHook({
      cwd,
      stdin: JSON.stringify({ hook_event_name: 'beforeSubmitPrompt', prompt: 'plan the rollout' })
    });
    assert.doesNotMatch(prompt.stdout, /TDD Guard is on/);
    assert.doesNotMatch(prompt.stdout, /additional_context/);

    saveTddGuardState(cwd, { disabled: false, lastTestOutcome: 'fail' });
    const write = runTddGuardHook({
      cwd,
      stdin: JSON.stringify({
        hook_event_name: 'preToolUse',
        tool_name: 'Write',
        tool_input: { path: 'src/foo.ts', contents: 'export const n = 1;' }
      })
    });
    assert.match(write.stdout, /"permission":"allow"/);
    assert.match(write.stdout, /do not add tests that only lock wording/i);
    assert.match(write.stdout, /do not add tests that only grep production source/i);
    assert.match(write.stdout, /assert the observable result/i);
  });

  it('denies a production Write before red and allows it after a failing test run', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const cwd = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-tdd-'));
    const deny = runTddGuardHook({
      cwd,
      stdin: JSON.stringify({
        hook_event_name: 'preToolUse',
        tool_name: 'Write',
        tool_input: { path: 'src/foo.ts', contents: 'export const n = 1;' }
      })
    });
    assert.match(deny.stdout, /"permission":"deny"/);

    saveTddGuardState(cwd, { disabled: false, lastTestOutcome: 'fail' });
    const allow = runTddGuardHook({
      cwd,
      stdin: JSON.stringify({
        hook_event_name: 'preToolUse',
        tool_name: 'Write',
        tool_input: { path: 'src/foo.ts', contents: 'export const n = 1;' }
      })
    });
    assert.match(allow.stdout, /"permission":"allow"/);
  });

  it('asks for pre-commit on stop after a source write and ignores a docs edit', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const cwd = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-tdd-changed-'));
    saveTddGuardState(cwd, { disabled: false, lastTestOutcome: 'fail' });
    runTddGuardHook({
      cwd,
      stdin: JSON.stringify({
        hook_event_name: 'preToolUse',
        tool_name: 'Write',
        tool_input: { path: 'docs/plan.md', contents: '# plan\n' }
      })
    });
    const afterDocs = runTddGuardHook({
      cwd,
      stdin: JSON.stringify({ hook_event_name: 'stop', status: 'completed', loop_count: 0 })
    });
    assert.doesNotMatch(afterDocs.stdout, /agent-pre-commit/);

    runTddGuardHook({
      cwd,
      stdin: JSON.stringify({
        hook_event_name: 'preToolUse',
        tool_name: 'Write',
        tool_input: { path: 'src/foo.ts', contents: 'export const n = 1;\n' }
      })
    });
    const afterSource = runTddGuardHook({
      cwd,
      stdin: JSON.stringify({ hook_event_name: 'stop', status: 'completed', loop_count: 0 })
    });
    assert.match(afterSource.stdout, /agent-pre-commit/);
  });

  it('skips the pre-commit stop reminder when no source file changed', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const cwd = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-tdd-plan-'));
    saveTddGuardState(cwd, { disabled: false, lastTestOutcome: 'pass' });
    const result = runTddGuardHook({
      cwd,
      stdin: JSON.stringify({ hook_event_name: 'stop', status: 'completed', loop_count: 0 })
    });
    assert.doesNotMatch(result.stdout, /agent-pre-commit/);
    assert.doesNotMatch(result.stdout, /followup_message/);
  });

  it('asks for one conventional commit subject of at most 100 characters on stop', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const cwd = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-tdd-subject-'));
    saveTddGuardState(cwd, { disabled: false, lastTestOutcome: 'pass', codeChanged: true });
    const result = runTddGuardHook({
      cwd,
      stdin: JSON.stringify({ hook_event_name: 'stop', status: 'completed', loop_count: 0 })
    });
    assert.match(result.stdout, /conventional commit subject/i);
    assert.match(result.stdout, /100 characters/);
  });

  it('reminds agent-pre-commit on stop after a test run, once', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const cwd = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-tdd-stop-'));
    saveTddGuardState(cwd, { disabled: false, lastTestOutcome: 'pass', codeChanged: true });
    const first = runTddGuardHook({
      cwd,
      stdin: JSON.stringify({ hook_event_name: 'stop', status: 'completed', loop_count: 0 })
    });
    assert.match(first.stdout, /agent-pre-commit/);
    assert.match(first.stdout, /followup_message/);

    const second = runTddGuardHook({
      cwd,
      stdin: JSON.stringify({ hook_event_name: 'stop', status: 'completed', loop_count: 1 })
    });
    assert.doesNotMatch(second.stdout, /followup_message/);
  });
});

describe('installTddGuardHooks', () => {
  it('writes Cursor hooks.json, the shim script, and Claude settings without wiping extras', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const cwd = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-tdd-install-'));
    const cursorDir = path.join(cwd, 'cursor-config');
    const claudeDir = path.join(cwd, 'claude-config');
    fs.mkdirSync(cursorDir, { recursive: true });
    fs.writeFileSync(
      path.join(cursorDir, 'hooks.json'),
      JSON.stringify({
        version: 1,
        hooks: {
          afterFileEdit: [{ command: './fmt.sh' }],
          sessionStart: [{ command: '.cursor/hooks/waykit-tdd-guard.sh' }, { command: './other.sh' }],
          beforeSubmitPrompt: [{ command: '.cursor/hooks/waykit-tdd-guard.sh' }]
        }
      }),
      'utf8'
    );
    const result = installTddGuardHooks(cwd, { cursorDir, claudeDir });
    const cursor = JSON.parse(fs.readFileSync(result.cursorHooks, 'utf8')) as {
      hooks: {
        afterFileEdit: unknown[];
        preToolUse: Array<{ command: string }>;
        stop: Array<{ command: string; loop_limit?: number }>;
        sessionStart?: Array<{ command: string }>;
        beforeSubmitPrompt?: Array<{ command: string }>;
      };
    };
    assert.equal(cursor.hooks.afterFileEdit.length, 1);
    assert.equal(cursor.hooks.preToolUse[0]?.command, '.cursor/hooks/waykit-tdd-guard.sh');
    assert.equal(cursor.hooks.stop[0]?.command, '.cursor/hooks/waykit-tdd-guard.sh');
    assert.equal(cursor.hooks.stop[0]?.loop_limit, 1);
    assert.deepEqual(cursor.hooks.sessionStart, [{ command: './other.sh' }]);
    assert.equal(cursor.hooks.beforeSubmitPrompt, undefined);
    const claudeHooks = JSON.parse(fs.readFileSync(result.claudeSettings, 'utf8')) as {
      hooks: { UserPromptSubmit?: unknown; SessionStart?: unknown; Stop: unknown[] };
    };
    assert.equal(claudeHooks.hooks.UserPromptSubmit, undefined);
    assert.equal(claudeHooks.hooks.SessionStart, undefined);
    const hookScript = fs.readFileSync(result.hookScript, 'utf8');
    assert.match(hookScript, /tdd-guard/);
    assert.match(hookScript, /if \[\[ -x "\$HOME\/\.agents\/bin\/kit" \]\]/);
    const claude = JSON.parse(fs.readFileSync(result.claudeSettings, 'utf8')) as {
      hooks: { PreToolUse: unknown[]; Stop: unknown[] };
    };
    assert.ok(Array.isArray(claude.hooks.PreToolUse));
    assert.ok(Array.isArray(claude.hooks.Stop));
  });
});

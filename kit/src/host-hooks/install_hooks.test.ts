import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { installTddGuardHooks } from '../tdd-guard/install_hooks.js';
import { installHostHooks } from './install_hooks.js';

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

describe('installHostHooks', () => {
  it('writes format + stop hooks without removing TDD Guard entries', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const cwd = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-host-hooks-'));
    const cursorDir = path.join(cwd, 'cursor-config');
    const claudeDir = path.join(cwd, 'claude-config');

    installTddGuardHooks(cwd, { cursorDir, claudeDir });
    const result = installHostHooks(cwd, { cursorDir, claudeDir, withTelemetry: true });

    const cursor = JSON.parse(fs.readFileSync(result.cursorHooks, 'utf8')) as {
      hooks: {
        preToolUse: Array<{ command: string; matcher?: string }>;
        afterFileEdit: Array<{ command: string }>;
        stop: Array<{ command: string; loop_limit?: number }>;
      };
    };
    const commands = [
      ...cursor.hooks.preToolUse.map((h) => h.command),
      ...cursor.hooks.afterFileEdit.map((h) => h.command),
      ...cursor.hooks.stop.map((h) => h.command)
    ];
    assert.ok(commands.some((c) => c.includes('waykit-tdd-guard')));
    assert.ok(commands.some((c) => c.includes('waykit-host-hooks')));
    assert.equal(cursor.hooks.stop.filter((h) => h.command.includes('waykit-host-hooks'))[0]?.loop_limit, 1);
    assert.ok(cursor.hooks.preToolUse.some((h) => h.matcher?.includes('Skill')));

    const claude = JSON.parse(fs.readFileSync(result.claudeSettings, 'utf8')) as {
      hooks: {
        PreToolUse: Array<{ matcher?: string; hooks: Array<{ command: string }> }>;
        PostToolUse: Array<{ matcher?: string; hooks: Array<{ command: string }> }>;
        Stop: Array<{ hooks: Array<{ command: string }> }>;
      };
    };
    const claudeCommands = [
      ...claude.hooks.PreToolUse.flatMap((g) => g.hooks.map((h) => h.command)),
      ...claude.hooks.PostToolUse.flatMap((g) => g.hooks.map((h) => h.command)),
      ...claude.hooks.Stop.flatMap((g) => g.hooks.map((h) => h.command))
    ];
    assert.ok(claudeCommands.some((c) => c.includes('tdd-guard')));
    assert.ok(claudeCommands.some((c) => c.includes('wk hooks')));
    assert.ok(claude.hooks.PostToolUse.some((g) => g.matcher?.includes('Write')));
    assert.ok(claude.hooks.PreToolUse.some((g) => g.matcher === 'Skill'));

    const script = fs.readFileSync(result.hookScript, 'utf8');
    assert.match(script, /wk hooks/);
  });

  it('skips skill PreToolUse matcher when telemetry is not requested', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const cwd = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-host-hooks-notelem-'));
    const result = installHostHooks(cwd, {
      cursorDir: path.join(cwd, '.cursor'),
      claudeDir: path.join(cwd, '.claude'),
      withTelemetry: false
    });
    const cursor = JSON.parse(fs.readFileSync(result.cursorHooks, 'utf8')) as {
      hooks: { preToolUse?: unknown };
    };
    assert.equal(cursor.hooks.preToolUse, undefined);
  });
});

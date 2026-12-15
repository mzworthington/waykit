import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  applyClaudeAllowlist,
  encodeClaudeProjectPath,
  SAFE_STARTER_ALLOWLIST,
  suggestClaudeAllowlist
} from './allowlist.js';

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

describe('suggestClaudeAllowlist', () => {
  it('returns the starter allowlist when no session history exists', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const home = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-allow-home-'));
    const suggestion = suggestClaudeAllowlist({
      homeDir: home,
      projectRoot: '/tmp/demo-app'
    });
    assert.equal(suggestion.source, 'starter');
    assert.ok(suggestion.allow.includes('Bash(wk *)'));
    assert.ok(suggestion.ask.some((e) => e.includes('rm')));
    assert.equal(suggestion.allow.length, SAFE_STARTER_ALLOWLIST.length);
  });

  it('grows allow entries from approved Bash and MCP session lines', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const home = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-allow-hist-'));
    const projectRoot = '/tmp/demo-allowlist';
    const sessionDir = path.join(home, '.claude', 'projects', encodeClaudeProjectPath(projectRoot));
    fs.mkdirSync(sessionDir, { recursive: true });
    fs.writeFileSync(
      path.join(sessionDir, 'session.jsonl'),
      [
        JSON.stringify({
          toolName: 'Bash',
          toolInput: { command: 'pnpm test kit/src/host-hooks' },
          permissionDecision: 'allow'
        }),
        JSON.stringify({
          tool_name: 'mcp__linear__list_issues',
          tool_input: {},
          decision: 'approve'
        }),
        JSON.stringify({
          toolName: 'Bash',
          toolInput: { command: 'rm -rf /' },
          permissionDecision: 'deny'
        })
      ].join('\n'),
      'utf8'
    );

    const suggestion = suggestClaudeAllowlist({ homeDir: home, projectRoot });
    assert.equal(suggestion.source, 'session-history');
    assert.ok(suggestion.allow.some((e) => e.startsWith('Bash(pnpm test')));
    assert.ok(suggestion.allow.some((e) => e === 'mcp__linear__*'));
    assert.ok(suggestion.ask.some((e) => e.includes('rm')));
  });
});

describe('applyClaudeAllowlist', () => {
  it('writes recommended entries to settings.local.json by default', () => {
    fs.mkdirSync(path.join(repoDir, 'out'), { recursive: true });
    const cwd = fs.mkdtempSync(path.join(repoDir, 'out', 'wk-allow-apply-'));
    const suggestion = suggestClaudeAllowlist({
      homeDir: path.join(cwd, 'empty-home'),
      projectRoot: cwd
    });
    const result = applyClaudeAllowlist(cwd, suggestion, {
      local: true,
      claudeDir: path.join(cwd, '.claude')
    });
    assert.match(result.path, /settings\.local\.json$/);
    const body = JSON.parse(fs.readFileSync(result.path, 'utf8')) as {
      permissions: { allow: string[] };
    };
    assert.ok(body.permissions.allow.includes('Bash(wk *)'));
    assert.ok(result.allowCount >= SAFE_STARTER_ALLOWLIST.length);
  });
});

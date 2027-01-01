---
title: Opt-in host hooks beyond TDD
kind: sop
triggers:
  - host hooks
  - PostToolUse format
  - Stop verify
  - skill telemetry
  - wk hooks
  - permission allowlist
tools:
  - shell
---
# Standard Operating Procedure: Opt-in host hooks

Opt-in Cursor and Claude Code hooks that sit **beside** [TDD Guard](./tdd-guard.md). They do not replace or disable TDD Guard. Keep them off by default on consumer repos; install only when an operator wants harness nudges.

## Install (format + Stop verify)

```bash
wk hooks install
```

Writes (merge, never wipe):

- `.cursor/hooks.json` plus `.cursor/hooks/waykit-host-hooks.sh`
  - `afterFileEdit` / `postToolUse` → run the repo formatter when one is configured
  - `stop` → nudge [agent-pre-commit](../skills/agent-pre-commit/SKILL.md) and ship-verify / agent-ship-verify
- `.claude/settings.json` hooks
  - `PostToolUse` (`Write|Edit|MultiEdit`) → `wk hooks`
  - `Stop` → `wk hooks`

TDD Guard entries (`waykit-tdd-guard.sh` / `wk tdd-guard`) stay in place.

### Optional skill-invocation telemetry

```bash
wk hooks install --with-telemetry
```

Also wires PreToolUse matchers for `Skill` (and Cursor `Task`) so a skill id can be recorded for miss-rate loops. See [coding-agent observability](./coding-agent-observability.md) § Skill invocation telemetry.

## What the formatter does

`wk hooks` resolves, in order: `package.json` scripts `format` / `fmt`, Biome, Prettier, Ruff. It formats the edited file path from the hook event. If nothing is configured, the hook allows and stays quiet. Failures never deny the tool.

## Stop verify nudge

When enabled, Stop sends one follow-up: run agent-pre-commit (full repo hook), then prefer ship-verify / agent-ship-verify when that skill is installed. Does not commit. `loop_limit` is 1 on Cursor.

## Cursor hook log rotation

On Stop, `wk hooks` copies then truncates `~/.cursor/hooks/cursor_otel_hook.log` when it exceeds 10 MB and keeps 3 older copies. Override with `WAYKIT_CURSOR_OTEL_LOG`, `WAYKIT_CURSOR_OTEL_LOG_MAX_BYTES` and `WAYKIT_CURSOR_OTEL_LOG_KEEP`. Run `wk hooks rotate-otel-log` to rotate now. A rotation miss never fails the Cursor turn. The live file stays in place so the next hook write continues. See [coding-agent observability](./coding-agent-observability.md).

## Opt out (no kit prose edits)

| Path | Effect |
|------|--------|
| `wk hooks disable` / `enable` | Session state under `.waykit/hooks/state.json` |
| `WAYKIT_HOST_HOOKS=0` | Skip format + Stop nudge |
| `WAYKIT_SKILL_TELEMETRY=0` | Skip skill-name events only |
| Claude `.claude/settings.local.json` | Local override / empty hooks without editing committed settings |

## Claude permission allowlist helper

Claude-only. Not always-on in `AGENTS.md`. Prefer allowlists and [auto mode](https://code.claude.com/docs/en/permission-modes) over `--dangerously-skip-permissions`.

```bash
wk hooks allowlist suggest
wk hooks allowlist apply          # writes .claude/settings.local.json
wk hooks allowlist apply --project  # merges into .claude/settings.json
```

`suggest` scans `~/.claude/projects` session JSONL when present and merges safe Bash/MCP patterns onto a starter allowlist. Destructive patterns stay in `ask`. Host narrative: [Hosts](../docs/hosts.md) § Claude permissions.

## Agent behavior

Hooks catch skipped format and forgotten verify. They do not replace the behavior catalog, TDD Guard red-before-green, or EDD miss-rate analysis.

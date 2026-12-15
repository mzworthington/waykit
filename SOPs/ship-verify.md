---
title: Ship / verify gate
kind: sop
triggers:
  - ship
  - verify
  - prove it runs
  - product verification
  - COMPLETE
  - deslop
  - prepare PR
tools:
  - read
  - shell
---
# Standard Operating Procedure: Ship / verify

Use with [agent-ship](../skills/agent-ship/SKILL.md). Aligns with the prove-by-running intent from MZW-189: a green unit suite alone is not enough when a change crosses a product port.

## 1. Classify the change

| Class | Touches | Proof that counts |
|-------|---------|-------------------|
| **Pure logic** | Domain / handlers only; no CLI, UI, worker, MCP, HTTP, or published artifact surface | Unit / slice tests green (catalog cases for the change) |
| **Port crossing** | CLI, UI, browser, worker, MCP tool, public HTTP, packaged binary, or other operator-facing surface | A **recorded** product-surface run: command + exit/output, or browser/UI check with what was observed |

If unsure, treat as port crossing.

## 2. Product verify (required before COMPLETE)

1. Prefer a **repo-local product verification skill** when present (signup-flow-driver, checkout-verifier, …). Scaffold from [templates/product-verification-skill/](../templates/product-verification-skill/).
2. Otherwise run the nearest product surface:
   - CLI / `wk` / scripts → the changed command with a real args path
   - Web UI → browser or harness check of the touched journey
   - Worker / MCP → invoke the tool or job against a local or documented target
3. Record in the handover: **command or check**, **result**, **what it proves**.
4. **Refuse COMPLETE** when only unit tests are green and no product verify was recorded for a port-crossing change. Name the exact command or browser check to run next. Do not invent a PR title yet.

Unit tests remain valid proof for pure logic. They never substitute for a missing port-crossing run.

## 3. Simplify / deslop

After verify passes:

- Remove dead branches, unused exports, and speculative abstractions introduced in this change
- Prefer the smallest diff that keeps the recorded proof green
- Do not open a broad prune/hotspot pass unless the user asked ([agent-prune](../skills/agent-prune/SKILL.md))

## 4. Quality gate, then PR title

1. Run [agent-pre-commit](../skills/agent-pre-commit/SKILL.md) (repo hook or every command it names). Subset vitest is not PASS.
2. Only then output a conventional **PR title** / commit subject ([conventional-commits.md](./conventional-commits.md), [linear-ticket-workflow.md](./linear-ticket-workflow.md)).
3. Version cuts, changelogs, and flag expiry stay on [agent-release](../skills/agent-release/SKILL.md) — this gate does not replace release.

## 5. Hosts

Install via skill profiles (`wk skills` / core profile). Cursor and Claude both load Agent Skills from the installed profile paths ([docs/hosts.md](../docs/hosts.md)). Do not add Claude-only always-on rules for this gate.

## 6. Handover snippet

```markdown
## Ship verify
- Class: pure logic | port crossing
- Proof: `<command or browser check>` → `<result>`
- Deslop: done | n/a (reason)
- Pre-commit: PASS | FAIL
- Status: COMPLETE | BLOCKED (missing proof: run …)
```

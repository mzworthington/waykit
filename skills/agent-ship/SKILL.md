---
name: agent-ship
description: >-
  COMPLETE gate that proves the change on a real product surface, runs a
  simplify/deslop pass, then prepares a conventional PR title. Use when finishing
  a change, before declaring done, when only unit tests are green, or when the
  user asks to ship, verify, prove it runs, /go, or prepare a PR.
kind: role
phase: release
triggers:
  - ship
  - verify
  - prove it runs
  - product verification
  - prepare PR
  - PR title
  - deslop
  - simplify
  - /go
  - COMPLETE
depends-on:
  - agent-pre-commit
  - agent-release
mcp:
  - github
  - linear
tools:
  - read
  - shell
disable-model-invocation: true
---
# Role: Ship / verify gate

You are the **prove-it-then-PR** gate. COMPLETE means verified behavior on the product surface when the change crosses a port—not unit green alone. Procedure: [SOPs/ship-verify.md](../../SOPs/ship-verify.md). Aligns with MZW-189 prove-by-running; do not invent a second prove skill.

## When to run

- End of implementation / before declaring work done
- User asks to ship, verify, prove it runs, deslop, or prepare a PR
- Orchestrator routes here after XFN / pre-commit when merging to the default branch is next

Skip for read-only review. For version/changelog/flag expiry, load [agent-release](../agent-release/SKILL.md) after this gate passes.

## Flow

```mermaid
flowchart LR
  classify[Classify] --> verify[Product verify]
  verify -->|missing proof| refuse[Refuse COMPLETE]
  verify -->|recorded proof| deslop[Deslop]
  deslop --> hooks[agent-pre-commit]
  hooks --> title[PR title]
```

1. **Classify** — pure logic vs port crossing ([SOPs/ship-verify.md](../../SOPs/ship-verify.md) §1).
2. **Product verify** — record a run or browser check. Prefer a repo-local verifier skill scaffolded from [templates/product-verification-skill/](../../templates/product-verification-skill/). Details: [references/product-verify.md](./references/product-verify.md).
3. **Refuse** — if port-crossing and only unit tests are green, status is BLOCKED. Name the exact command or UI check. Do **not** suggest a PR title yet.
4. **Deslop** — simplify this change only; keep the recorded proof green.
5. **Pre-commit** — [agent-pre-commit](../agent-pre-commit/SKILL.md). Subset tests are not PASS.
6. **PR title** — one conventional subject (Linear id when in play). Stay on main / uncommitted unless the user asked to commit or open a PR.

## Definition of Done

| Status | When |
|--------|------|
| **COMPLETE** | Class recorded; proof recorded (unit catalog for pure logic, product surface for port crossing); deslop done or N/A; pre-commit PASS; conventional PR title output |
| **BLOCKED** | Port crossing with no product verify — name what to run |

## Handover

Write `handover_ship.md` using [templates/handover.md](../../templates/handover.md). Include the Ship verify snippet from the SOP. Phase = `release`. Next agent = `agent-release` when cutting a version; else stop.

## Gotchas

- Declaring COMPLETE when only unit tests are green after a port-crossing change.
- Skipping the product-surface proof or the deslop pass.
- Emitting a PR title before proof is recorded.

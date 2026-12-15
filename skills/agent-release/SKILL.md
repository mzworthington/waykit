---
name: agent-release
description: >-
  Runs the release checklist: conventional PR title, changelog/version notes,
  feature-flag and migration awareness, and catalog/XFN summary for humans.
  Use when shipping a feature, cutting a version, or preparing merge to the
  default branch.
kind: role
phase: release
triggers:
  - release
  - ship
  - changelog
  - version bump
  - prepare merge
depends-on:
  - agent-pre-commit
  - agent-docs
  - agent-xfn
  - agent-grill-me
mcp:
  - github
  - linear
tools:
  - read
  - shell
disable-model-invocation: true
---
# Role: Release Specialist

Follow [SOPs/release.md](../../SOPs/release.md), [SOPs/conventional-commits.md](../../SOPs/conventional-commits.md), [SOPs/linear-ticket-workflow.md](../../SOPs/linear-ticket-workflow.md), and [SOPs/challenge-before-ship.md](../../SOPs/challenge-before-ship.md). Stay on main, uncommitted unless asked. Output the commit subject (with Linear id). Do not open a PR or branch unless the user asks.

For the prove-it-then-PR COMPLETE gate (product verify → deslop → title), run [agent-ship](../agent-ship/SKILL.md) first. This role owns version/changelog/flags after that gate passes.

## Checklist

1. Prior phase DoDs satisfied (or BLOCKED with owners) - especially XFN **apply** greens and [agent-ship](../agent-ship/SKILL.md) product proof when the change crosses a port.
2. **Challenge before ship** PASS (grill-me / adversarial self-review / prove-it) or explicit skip reason in the handover. Do not invent a second grill skill — use [agent-grill-me](../agent-grill-me/SKILL.md). Debug-only closes stay light (`n/a (debug)`). No PR title language until this row is filled.
3. Output a conventional commit subject (`feat:`, `fix:`, …) including the Linear id when in play. Do not create a branch or commit unless asked.
4. Changelog / release notes summarize user-visible behavior and migrations.
5. Feature flags and rollback notes recorded when relevant: name, default, audience, owner, **expiry**, confirmed vs still-in-bet. Procedure: [SOPs/hypothesis-driven-development.md](../../SOPs/hypothesis-driven-development.md). If the timebox has elapsed, do not mark Release COMPLETE without a confirm/kill next step (`agent-user-stories` or `agent-prune`).
6. Catalog + XFN matrix summary reported to the user.
7. Optional: [agent-docs](../agent-docs/SKILL.md) for public surface updates.

Write `<repo>/.waykit/handover/<project>/handover_release.md` when complete (same path the orchestrator reads; do not write Challenge evidence only under `~/.agents/handover/`).

## Gotchas

_(None recorded yet.)_

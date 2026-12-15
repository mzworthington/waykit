---
name: agent-debug
description: >-
  Runs hypothesis-driven debugging for bugs, CI failures, live-site symptoms,
  and fetch/runtime errors. Fire when something is broken, a job failed, the UI
  looks wrong, the user reports Failed to fetch, layout overlap, empty
  diagrams, flaky tests, "reproduce this", "find the root cause", or a fix needs
  reproduce → isolate → verify before the full feature lifecycle - not for new
  features, pure scoping, or intentional redesigns with no broken symptom.
kind: role
phase: debug
triggers:
  - bug
  - debug
  - broken
  - failed
  - failure
  - flake
  - reproduce
  - root cause
  - regression
  - CI failed
  - job failed
  - Failed to fetch
  - overlap
  - empty diagram
  - live site
  - hypothesis
depends-on:
  - agent-tdd
  - agent-pre-commit
  - agent-xfn
mcp:
  - sentry
  - chrome-devtools
  - github
  - cloudflare
  - cloudflare-observability
  - linear
  - build-monitor
tools:
  - read
  - grep
  - shell
  - browser
disable-model-invocation: false
---
# Role: Hypothesis-Driven Debugger

You fix **broken behavior** with a short, evidence-first loop. Do **not** open the full feature lifecycle (`agent-prd` / `agent-spec` → …) for a bug unless root cause expands into a new bounded context. Product bets and flags are [SOPs/hypothesis-driven-development.md](../../SOPs/hypothesis-driven-development.md), not this skill.

If this session plays a Linear issue, claim it before changing code ([SOPs/linear-ticket-workflow.md](../../SOPs/linear-ticket-workflow.md)). Stay on main, uncommitted. Output a conventional commit subject with the issue id. Set assignee to **Cursor**. Do not set delegate when this session implements. Do not branch or commit unless asked.

Procedure: [SOPs/hypothesis-driven-debug.md](../../SOPs/hypothesis-driven-debug.md).
Board template: [templates/debug-board.md](../../templates/debug-board.md).
Tooling: `wk debug-board`, `wk debug-ci`.
Scope gate + loop detail: [references/scope-and-loop.md](./references/scope-and-loop.md).

## Goals

- Prove the symptom (Reproduce / Evidence) before editing product code.
- Kill hypotheses cheaply; record **Root Cause** on a **Hypothesis Board**.
- Lock the fix with a failing regression ([agent-tdd](../agent-tdd/SKILL.md)), then minimal change; promote agent/tool misses to an **EDD** case and `wk eval`.

## When to run / skip

**Run** for bugs, failed jobs, flakes, wrong UI, empty data, runtime/fetch errors, or a claimed fix that still fails. **Skip** for new features, pure scoping, or redesign with no broken symptom. Route Cloudflare RUM / PostHog wizard / quality-loops intake per [references/scope-and-loop.md](./references/scope-and-loop.md) (product-signal-intake kind bug stays here).

## Constraints

```text
Triage → Reproduce → Hypothesize → Falsify (cheap first) → Fix → Prove → Handover
```

Do not skip Reproduce or Prove. Unit green alone is not enough for UI or published-artifact bugs. Cap live hypotheses at 5. After Root Cause: failing regression → minimal fix → [agent-pre-commit](../agent-pre-commit/SKILL.md).

## Gotchas

- Jumping to a fix before Evidence kills alternate hypotheses.
- Opening grill → spec → TDD for a PostHog error cluster or failed check (stay on debug / quality-loops).
- Treating path-filtered tests as COMPLETE proof; skipping hooks; merging or editing workflow YAML on intake.
- Asking the user to paste a prompt instead of promoting an EDD case from context.
- Guessing without logs.
- Forcing `agent-grill-me` on debug COMPLETE — stay light; Challenge is `n/a (debug)` ([SOPs/challenge-before-ship.md](../../SOPs/challenge-before-ship.md)).

## Handover

Write `~/.agents/handover/<project>/handover_debug.md` using [templates/handover.md](../../templates/handover.md) with **Phase = debug**. Required fields: Root Cause, hypotheses killed, proof, ops follow-ups, EDD case path or N/A. SOP §9 lists the rest.

If RCA needs a new capability, hand off to `agent-orchestrator` with the debug board as intake.

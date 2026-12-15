---
title: Session hygiene - rewind, compact, new task
kind: sop
triggers:
  - session hygiene
  - rewind
  - compact
  - context rot
  - dumb zone
  - new session
  - correction stacking
tools:
  - shell
---
# Standard Operating Procedure: Session hygiene

Keep the active session sharp. Prefer **rewind**, **compact-with-hint**, or a **fresh session** over stacking corrections into a rotting context. Always-on size is separate — see [context-budget.md](./context-budget.md).

Intelligence-sensitive work degrades well before the hard window fills (**~30–40%** utilization is a practical “dumb zone” cue; exact % varies by task and host). Do not wait for auto-compact to save a bad trajectory.

## Rules

| Situation | Do |
|-----------|----|
| Genuinely **new task** (new ticket, unrelated bug, different feature) | **New session**. Leave a short handover or brief; do not carry the old thread. |
| Approach failed; files already read | **Rewind / checkpoint** to before the bad attempt, then re-prompt with the lesson. Do not pile “that failed, try X” on top of failed tool noise. |
| Same task, history is fat but direction is right | **`/compact` with an explicit hint** (what to keep / drop). Prefer steered compact over blind auto-compact. |
| Same task, history is contaminated or you need a human-written brief | **Clear** + paste a tight handoff (goal, constraints, files that matter, ruled-out approaches). |
| Exploration / logs / broad search would drown the parent | **Spawn a subagent** for tool-noise; parent keeps only the conclusion. See [subagent-launch.md](./subagent-launch.md). |

Related work that still needs the same files (e.g. docs right after an implement) may stay in-session when re-reading would cost more than rot risk — default remains **new task → new session**.

## Operator cues

- Correction count rising while quality falls → rewind or clear, not another patch in-place.
- Mid-session “feels dumb” / flaky tool choice → check utilization; compact with a hint or hand off.
- Parent chat filling with search dumps or MCP payloads → subagent; return a short answer only.
- Ending a feature or debug slice → handover or clear before the next ticket.

## Measure (bootstrap only)

```bash
pnpm wk measure-context
```

That gate is for **always-on** bootstrap size, not mid-session rot. Hygiene stays **on-demand** (this SOP / kit-knowledge `get_sop session-hygiene`).

## Sources (compressed)

Thariq / Claude Code session tips (rewind over correction piles; new task = new session; compact with instructions). Dex Horthy “dumb zone” / intentional compaction (subagents for tool-noise; keep working context lean).

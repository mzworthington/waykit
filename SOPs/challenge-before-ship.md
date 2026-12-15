---
title: Challenge before ship
kind: sop
triggers:
  - challenge-before-ship
  - grill before PR
  - prove-it COMPLETE
  - adversarial self-review
  - don't make a PR until I pass
tools:
  - read
---
# Standard Operating Procedure: Challenge before ship

Hard **COMPLETE** stop before PR language. “Looks good” is not a pass. Owned by the lifecycle close ([agent-orchestrator](../skills/agent-orchestrator/SKILL.md) **Close**, [agent-pre-commit](../skills/agent-pre-commit/SKILL.md), [agent-release](../skills/agent-release/SKILL.md)). Do **not** invent a second grill skill — reuse [agent-grill-me](../skills/agent-grill-me/SKILL.md).

## When it applies

| Job class | Gate |
|-----------|------|
| **Feature** / release / new capability (orchestrator lifecycle, Improvement that ships product behavior) | **Required.** Record a challenge **or** prove-it pass, **or** an explicit skip with reason. Status stays **BLOCKED** until one of those is in the handover. |
| **Debug-only** (`agent-debug`, Bug play, typo / failed job) | **Light.** Do **not** force `agent-grill-me` or a full grill frontier. Debug board **Prove** + pre-commit is enough. Record Challenge as `n/a (debug)` (optional one-line note). |

Classify with `wk job suggest` / [docs/today-jobs.md](../docs/today-jobs.md). When unsure, prefer the debug light path.

## What counts as a pass (feature)

Record **one** of the following in the handover **Challenge** section before suggesting a PR title or “ready to merge” language:

1. **Grill-me challenge** — Invoke [agent-grill-me](../skills/agent-grill-me/SKILL.md) on the ship decision (scope, risks, rollback, “what would make this wrong?”). Frontier emptied or user confirmed pass. Summarize settled challenges (not the full Q&A).
2. **Adversarial self-review** — Same skill’s grilling stance without a second skill: at least **two** concrete challenges to the diff answered in the handover (failure mode, missing proof, rollback hole, or silent catalog weaken). The agent may answer these ship challenges itself; the idea-grilling rule “never answer your own decision questions” does not apply to this method. “LGTM” / “looks good” alone fails.
3. **Prove-it** — Port-crossing Done line already required by orchestrator **Close** (command + output), and/or the ship/verify gate skill when that skill is installed. Cite the command or verifier.
4. **Explicit skip** — `skipped: <one-sentence reason>` (e.g. docs-only, pure rename with catalog unchanged). Empty reason fails.

Incomplete Challenge ⇒ **BLOCKED**, not COMPLETE. Pre-commit hook green does **not** waive this gate on the feature path.

## What does not count

- Hook / unit green alone
- “Looks good”, “LGTM”, or a restated summary with no challenge
- Opening the full feature lifecycle (grill → PRD → spec) for a debug-only job
- Inventing `agent-challenge-*` or a second grill skill

## Handover shape

Mirror [templates/handover.md](../templates/handover.md):

```markdown
## Challenge
| Field | Value |
|-------|-------|
| **Path** | feature \| debug \| skip |
| **Method** | grill-me \| adversarial-self-review \| prove-it \| n/a (debug) \| skipped |
| **Evidence** | summary, Done line, or skip reason |
| **Status** | PASS \| BLOCKED |
```

## Related

- Port-crossing prove-by-run: orchestrator **Close** / [MZW-189](https://linear.app/mzworthington/issue/MZW-189)
- Ship/verify skill (when present): sibling prove-it gate — do not duplicate its body here
- Idea grilling (pre-spec): [agent-grilling](../skills/agent-grilling/SKILL.md) / [agent-grill-me](../skills/agent-grill-me/SKILL.md)

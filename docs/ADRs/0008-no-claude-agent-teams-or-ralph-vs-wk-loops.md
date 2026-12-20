---
status: Accepted
date: 2026-12-15
deciders: [kit maintainers]
---

# 0008. No Claude agent teams or Ralph loops alongside wk loops

## Context and Problem Statement

Claude Code best-practice material promotes **agent teams** (experimental multi-session lead + teammates with a shared task list) and **Ralph-style / `/loop` unattended iterate-until-done** loops. Waykit already has portable specialist isolation ([subagent-launch](../../SOPs/subagent-launch.md), worktrees in [git-worktrees](../../SOPs/git-worktrees.md)) and an unattended quality path ([quality-loops](../../SOPs/quality-loops.md) / `wk loops`). The question: adopt either pattern into the kit, or keep them out?

## Decision Drivers

* Portable first — Cursor, Claude, Copilot, Antigravity; no Claude-only always-on surface
* One unattended system — typed Linear tickets, hygiene, work picker, draft PR, spend cap
* Do not grow the host-subagent generate list without miss-rate evidence
* Avoid a second coordination model that fights the orchestrator + handover contract

## Considered Options

* **Option A:** Adopt Claude agent teams as a Waykit parallelism model (stubs, SOPs, or host writers)
* **Option B:** Adopt Ralph / self-evolving unattended loops alongside or instead of `wk loops`
* **Option C:** **No-go** on both as kit features; keep worktrees + existing `wk loops`; Claude host experiments stay outside the kit

## Decision Outcome

Chosen option: "**Option C (no-go)**", because agent teams are Claude-experimental, lack teammate worktree isolation, and duplicate the orchestrator’s job at higher token cost; Ralph-style unattended loops duplicate `wk loops` without Linear typing, hygiene, allowlist, or draft-PR discipline.

| Pattern | Overlap with Waykit | Gap vs Waykit | Go / no-go |
|---------|---------------------|---------------|------------|
| Claude agent teams | Parallel specialists, lead/router metaphor | Claude-only; experimental; teammates share a checkout; no handover/`COMPLETE` contract; generate-list pressure | **No-go** |
| Ralph / `/loop` unattended | Iterate until a check passes | No Linear hub, fingerprint hygiene, work-picker allowlist, or spend catalog; second unattended brain | **No-go** |
| Git worktrees (portable) | Isolates parallel writers | Host UX differs (Claude `--worktree` vs Cursor manual) | **Go** (shipped as SOP + `launch-prompt --worktree`, not this ADR’s scope) |

### Consequences

* Good, because parallelism stays portable (worktrees + allowlisted Tasks) and unattended work stays one loop (`wk loops`)
* Bad, because Claude-only operators do not get a first-class agent-teams or Ralph adapter in the kit
* Follow-up: **none from a go decision** — this ticket stays evaluation-only. Revisit only if (1) agent teams gain portable isolation and a host-neutral contract, or (2) miss-rate evidence shows the allowlist needs a different coordination model. Do not file implementation children from this ADR.

## Architecture sketch

```mermaid
flowchart TB
  subgraph keep [Keep]
    Orch[agent-orchestrator parent]
    Launch[wk agents launch-prompt]
    WT[git worktrees SOP]
    Loops[wk loops / quality-loops]
    Orch --> Launch
    Launch --> WT
    Loops --> Linear[Typed Linear tickets]
  end
  subgraph nogo [No-go as kit features]
    Teams[Claude agent teams]
    Ralph[Ralph / self-evolving loops]
  end
  Teams -.->|do not adopt| keep
  Ralph -.->|do not adopt| keep
```

## Links

* Related ADRs: [0003](./0003-edd-default-for-agent-contracts.md), [0004](./0004-thin-bootstrap-kit-knowledge-one-mcp-profile.md), [0009](./0009-repo-loops-dsl-kit-owned-apply.md)
* Issues: [MZW-246](https://linear.app/mzworthington/issue/MZW-246), parent [MZW-232](https://linear.app/mzworthington/issue/MZW-232)
* SOPs: [quality-loops](../../SOPs/quality-loops.md), [subagent-launch](../../SOPs/subagent-launch.md), [git-worktrees](../../SOPs/git-worktrees.md)
* Source intake: [claude-code-best-practice](https://github.com/shanraisshan/claude-code-best-practice); Claude docs on [agent teams](https://code.claude.com/docs/en/agent-teams) and [worktrees](https://code.claude.com/docs/en/worktrees)

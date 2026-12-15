---
title: Git worktrees for parallel specialists
kind: sop
triggers:
  - git worktree
  - worktrees
  - parallel specialists
  - concurrent edits
  - shared checkout
tools:
  - shell
---
# Standard Operating Procedure: Git worktrees for parallel specialists

Use when the parent launches **two or more write specialists** that would otherwise edit the same checkout. Worktrees isolate file edits. They do not replace the handover contract or the subagent allowlist.

Handover and launch: [subagent-launch.md](./subagent-launch.md). Ticket git defaults: [linear-ticket-workflow.md](./linear-ticket-workflow.md). Hosts that get stubs: [docs/hosts.md](../docs/hosts.md) (Cursor Task, Claude agent). Copilot and Antigravity stay skills-only for specialists — isolate with a second clone or a manual worktree if you must parallelize there.

## When

| Situation | Worktree? |
|-----------|-----------|
| Parallel write specialists (e.g. debug + tdd on overlapping paths) | Yes — one worktree per writer |
| Sequential lifecycle (spec → tdd → xfn) | No — same checkout is fine |
| Readonly audit (`agent-review` / `agent-security` / `agent-arch-drift`) | Optional; prefer the writer's worktree or a clean primary worktree |
| Tiny typo in the parent | No |

Do not expand the host-subagent generate list to “get more parallelism.” Measure with `wk eval miss-rate` first ([subagent-launch.md](./subagent-launch.md) Kill).

## Layout

Prefer a sibling directory outside the primary checkout so tools that walk `.` do not see nested worktrees as untracked noise:

```text
~/src/my-app/                 # primary checkout (orchestrator parent)
~/src/my-app-wt-debug/        # worktree for agent-debug
~/src/my-app-wt-tdd/          # worktree for agent-tdd
```

Name the worktree branch after the Linear id when playing a ticket (`MZW-245-debug`). Keep the primary checkout on the branch the orchestrator owns. The worktree branch is only for isolation — it does **not** waive [linear-ticket-workflow.md](./linear-ticket-workflow.md): the child still leaves the tree **uncommitted** and outputs the conventional subject unless the user explicitly asked to commit.

## Create

From the **primary** checkout, base the new worktree on the commit the orchestrator currently has checked out (`HEAD`), not a remote default:

```bash
git worktree add -b <branch> ../my-app-wt-<role> HEAD
cd ../my-app-wt-<role>
# install deps / copy gitignored env if the project needs them
```

**One edit root.** Pass that exact directory to `wk agents launch-prompt --worktree`. Cursor: create the worktree with git, then open the Task with that cwd (or rely on the absolute path in the prompt). Claude: either use the sibling path above, or start with `claude --worktree <name>` under `.claude/worktrees/<name>/` — then pass **that** path to `--worktree`. Do not mix a sibling path in the prompt with a Claude-managed cwd.

Add host-managed worktree dirs to `.gitignore` when the host keeps them inside the repo (e.g. `.claude/worktrees/`).

## Launch

Print the Task body with the worktree path (CLI resolves handovers and the worktree to absolute paths on the primary):

```bash
wk agents launch-prompt --skill agent-tdd --project my-app \
  --linear MZW-59 \
  --handover .waykit/handover/my-app/handover_spec.md \
  --worktree ../my-app-wt-tdd \
  --next agent-xfn
```

The child edits and tests only inside the named worktree path. It must **not** `git checkout` the primary branch (that checkout is already bound). It must **not** commit unless asked. Write `COMPLETE` / `BLOCKED` only to the **absolute** primary handover paths in the prompt — never to a `.waykit/` under the worktree.

## Use

1. Parent creates the worktree from primary `HEAD` (or reuses a clean one) before launch.
2. Parent pastes `launch-prompt` output into the Cursor Task / Claude agent.
3. Child cwd = the single `--worktree` path; stay uncommitted; output the conventional subject.
4. Parent reads `COMPLETE` / `BLOCKED` from the primary handover paths on disk.
5. Parent is the sole integrator: apply the child’s diff onto the orchestrator branch (patch, cherry-pick after an explicit commit, or ask the user to commit) — one integrator.

Do not let two writers share one worktree. Do not point a write specialist at the primary checkout while another writer is active there.

## Cleanup

When the specialist is done and the work is integrated or abandoned:

```bash
git worktree remove ../my-app-wt-<role>
git branch -d <branch>   # or -D if abandoned
git worktree prune
```

If git refuses removal, unlock or finish the other session first (`git worktree list`, `git worktree unlock <path>`). Copy out gitignored files you still need before removing a host-managed worktree.

## Kill

Stop using worktrees for a route when merge conflicts from parallel writers cost more than serial handovers, or when the parent cannot name a single integrator. Prefer sequential specialists on one checkout in that case.

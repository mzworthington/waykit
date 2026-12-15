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

Handover and launch: [subagent-launch.md](./subagent-launch.md). Hosts that get stubs: [docs/hosts.md](../docs/hosts.md) (Cursor Task, Claude agent). Copilot and Antigravity stay skills-only for specialists — isolate with a second clone or a manual worktree if you must parallelize there.

## When

| Situation | Worktree? |
|-----------|-----------|
| Parallel write specialists (e.g. debug + tdd on overlapping paths) | Yes — one worktree per writer |
| Sequential lifecycle (spec → tdd → xfn) | No — same checkout is fine |
| Readonly audit (`agent-review` / `agent-security` / `agent-arch-drift`) | Optional; prefer the writer's worktree or a clean main worktree |
| Tiny typo in the parent | No |

Do not expand the host-subagent generate list to “get more parallelism.” Measure with `wk eval miss-rate` first ([subagent-launch.md](./subagent-launch.md) Kill).

## Layout

Prefer a sibling directory outside the main checkout so tools that walk `.` do not see nested worktrees as untracked noise:

```text
~/src/my-app/                 # primary checkout (orchestrator parent)
~/src/my-app-wt-debug/        # worktree for agent-debug
~/src/my-app-wt-tdd/          # worktree for agent-tdd
```

Name the branch after the Linear id when playing a ticket (`MZW-245-debug`). Keep the primary checkout on the branch the orchestrator owns.

## Create

From the **primary** checkout:

```bash
git fetch origin
git worktree add -b <branch> ../my-app-wt-<role> origin/main
cd ../my-app-wt-<role>
# install deps / copy gitignored env if the project needs them
```

Claude Code may also start with `claude --worktree <name>` (host-managed under `.claude/worktrees/`). Cursor has no equivalent flag — create the worktree with git, then open a Task whose cwd is that path (or pass the path in the launch prompt).

Add host-managed worktree dirs to `.gitignore` when the host keeps them inside the repo (e.g. `.claude/worktrees/`).

## Launch

Print the Task body with the worktree path:

```bash
wk agents launch-prompt --skill agent-tdd --project my-app \
  --linear MZW-59 \
  --handover .waykit/handover/my-app/handover_spec.md \
  --worktree ../my-app-wt-tdd \
  --next agent-xfn
```

The child must treat `--worktree` as its working directory for edits, tests, and commits. Handover paths stay under the **primary** repo’s `.waykit/handover/` (shared contract). Do not invent a second handover tree inside the worktree.

## Use

1. Parent creates the worktree (or reuses a clean one) before launch.
2. Parent pastes `launch-prompt` output into the Cursor Task / Claude agent.
3. Child runs only inside the named worktree path.
4. Parent reads `COMPLETE` / `BLOCKED` from the primary handover on disk.
5. Integrate (merge / cherry-pick / PR) from the worktree branch back to the orchestrator’s branch when the phase is done — one integrator, usually the parent.

Do not let two writers share one worktree. Do not point a write specialist at the primary checkout while another writer is active there.

## Cleanup

When the specialist is done and the branch is integrated or abandoned:

```bash
git worktree remove ../my-app-wt-<role>
git branch -d <branch>   # or -D if abandoned
git worktree prune
```

If git refuses removal, unlock or finish the other session first (`git worktree list`, `git worktree unlock <path>`). Copy out gitignored files you still need before removing a host-managed worktree.

## Kill

Stop using worktrees for a route when merge conflicts from parallel writers cost more than serial handovers, or when the parent cannot name a single integrator. Prefer sequential specialists on one checkout in that case.

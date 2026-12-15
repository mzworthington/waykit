---
description: "Print a host Task prompt for an allowlisted specialist"
argument-hint: [skill] [project]
---
# Launch an allowlisted specialist

Print a host Task prompt for a Waykit subagent. Prefer commands over inventing a second agent.

## Steps

1. Run `wk agents status`. If mode is skills-only, **do not** launch a host Task: load `skills/<skill>/SKILL.md` in the parent and stop.
2. Parse `$ARGUMENTS` as `<skill> [project]`. Default project to the current directory basename.
3. Only when status is launch mode: run `wk agents launch-prompt --skill <skill> --project <project>` (add `--linear`, `--handover`, `--next`, `--dod` when the operator named them).
4. Paste the printed prompt into a host Task / subagent. Read `COMPLETE`/`BLOCKED` from the handover.

Allowlist and metaphor: `docs/subagents.md`. Playbooks stay in `skills/*/SKILL.md`.

# Product verification skill template

Scaffold a **repo-local** skill that encodes how to prove one product journey works (signup, checkout, smoke CLI, …). Linked from the kit ship gate: [agent-ship](../../skills/agent-ship/SKILL.md) / [SOPs/ship-verify.md](../../SOPs/ship-verify.md).

## Where to put it

Copy this folder into the **consumer app**, not into Waykit always-on files:

| Host | Destination |
|------|-------------|
| Cursor | `<app>/.cursor/skills/<name>/` |
| Claude Code / Agent Skills | `<app>` skill dir after `wk sync`, or `.agents/skills/<name>/` |
| Project overlay | `<app>/skills/<name>/` if the repo already loads that path |

Name the skill after the journey (`signup-flow-driver`, `checkout-verifier`). Keep it **skills-local** so hosts load it on trigger, not as an always-on rule.

## Scaffold

```bash
# from the app repo
cp -R "$(wk root 2>/dev/null || echo ~/.agents)/templates/product-verification-skill" \
  .cursor/skills/checkout-verifier
# then edit SKILL.md name/description/triggers and fill references/
```

If `wk root` is unavailable, copy from a Waykit checkout: `templates/product-verification-skill/`.

## Fill in

1. `SKILL.md` — name, description, triggers for the journey; keep body thin.
2. `references/scripts/` — commands or harness entrypoints that prove the flow.
3. `references/gotchas.md` — env, test accounts, flaky steps, cleanup.

## Relationship to the ship gate

[agent-ship](../../skills/agent-ship/SKILL.md) prefers these skills when classifying a port-crossing change. Unit tests alone still refuse COMPLETE for port crossings until a script or browser check from this skill (or a documented fallback) is recorded.

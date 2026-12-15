# Product verify discovery

Load from [agent-ship](../SKILL.md) when choosing how to prove a port-crossing change.

## Prefer repo-local verifier skills

Look for skills the app owns (not kit always-on):

| Location | Example |
|----------|---------|
| `<repo>/.cursor/skills/*/SKILL.md` | `signup-flow-driver`, `checkout-verifier` |
| `<repo>/.agents/skills/*/SKILL.md` | same |
| `<repo>/skills/*-verifier/SKILL.md` | project overlay |

Triggers in those files usually name the journey (`signup`, `checkout`, `smoke`). Run that skill’s documented script or browser steps.

Scaffold a new one from [templates/product-verification-skill/](../../../templates/product-verification-skill/) into the **app** skills tree. Keep it skills-local so sessions load it on demand.

## Fallback when no verifier skill exists

| Surface | Minimum proof |
|---------|----------------|
| CLI | Changed command with realistic args; capture exit code + key stdout |
| Web UI | Open the touched route/journey; note expected vs observed |
| Worker / queue | Enqueue or run once locally; confirm side effect |
| MCP tool | Call the tool against local/documented target; show result |
| HTTP API | `curl` or project smoke against the changed endpoint |

## Refusal line (copy into handover)

```text
BLOCKED: port-crossing change has no product verify.
Unit tests alone are not enough. Run: <exact command or browser check>.
```

Do not output a PR title until that line is cleared.

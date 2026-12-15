---
name: example-flow-verifier
description: >-
  Proves the JOURNEY product flow end-to-end (or via the documented smoke
  script). Use when shipping a change that touches JOURNEY, when agent-ship
  asks for product verify, or when the user asks to verify JOURNEY.
kind: role
phase: quality
triggers:
  - verify journey
  - journey flow
  - product verification
  - smoke journey
depends-on: []
tools:
  - read
  - shell
disable-model-invocation: true
---
# Role: Journey verifier

**Consumer-app skill** — keep this file in the app skills tree. Do not promote it into Waykit always-on bootstrap.

Rename this skill and replace `JOURNEY` / “Journey” with the real flow (`signup`, `checkout`, …).

## When to run

- [agent-ship](https://github.com/mzworthington/waykit/blob/main/skills/agent-ship/SKILL.md) product-verify step for a port-crossing change on this journey
- User asks to verify or smoke this flow before COMPLETE

## Proof steps

1. Read [references/scripts/](./references/scripts/) and run the documented entrypoint.
2. Confirm the expected outcome (exit 0, UI state, or API response).
3. Record command + result for the ship handover.
4. Note anything surprising under [Gotchas](./references/gotchas.md).

## Scripts

| Script | Proves |
|--------|--------|
| `references/scripts/smoke.sh` | Happy path for this journey |

## Gotchas

See [references/gotchas.md](./references/gotchas.md).

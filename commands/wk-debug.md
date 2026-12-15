---
description: "Board a typo, bug, or failed CI with the debug loop"
argument-hint: [project] [symptom]
---
# Typo, bug, or failed job

Waykit job `daily` · skill `agent-debug`. Source: `docs/today-jobs.md`.

Do not open grill → spec. Debug plus light XFN is the day-to-day default.

## Steps

1. **Reproduce** the symptom (local command, failing job, or live URL).
2. **Board it** with `wk debug-board <project> "<symptom>"`, then follow `agent-debug`.
3. **Light XFN** if you touched UI, auth, or an SLO path. Skip the rest with a reason.

## Shell recipe

Run:

```
wk debug-board <project> "<symptom>"
```

Substitute placeholders from `$ARGUMENTS` when the operator passed them.

Load the matching skill on demand. Do not paste `AGENTS.md`, philosophy, or SOP bodies into the chat.

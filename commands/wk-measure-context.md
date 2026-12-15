---
description: "Measure always-on bootstrap size vs the context budget"
argument-hint: [roots…]
---
# Always-on context is too fat

Waykit job `context` · skill `agent-pre-commit`. Source: `docs/today-jobs.md`.

Rules dumps are eating the window. You want a budget you can fail CI on.

## Steps

1. **Measure** with `wk measure-context`.
2. **Compose one MCP profile** so unused tool schemas stay out of the prompt.
3. **Hold the bar** with `wk check` (includes the context budget).

## Shell recipe

Run:

```
wk measure-context && wk check
```

Substitute placeholders from `$ARGUMENTS` when the operator passed them.

Load the matching skill on demand. Do not paste `AGENTS.md`, philosophy, or SOP bodies into the chat.

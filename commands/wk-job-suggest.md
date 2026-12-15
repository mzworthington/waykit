---
description: "Route a symptom to the smallest Waykit job and skill"
argument-hint: [symptom]
---
# Suggest a Waykit job

Classify the operator symptom with the Jobs-for-today catalog.

## Steps

1. If `$ARGUMENTS` is empty, ask for a one-line symptom.
2. Run `wk job suggest "$ARGUMENTS"`.
3. Follow the printed `skill` and `cmd`. Prefer debug over feature when unclear.
4. Open the feature lifecycle only when the suggestion is `feature`.

Source: `docs/today-jobs.md`. Do not bloat always-on context.

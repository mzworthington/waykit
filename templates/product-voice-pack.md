# Product voice pack (template)

Prefer a tracked `docs/voice.md` in the app repo (agents and git both see it). Optionally add a thin `.cursor/skills/<product>-docs/SKILL.md` that points at that file for Cursor skill discovery. Keep product vocabulary in the product repo - not in Waykit `agent-copy`. Load Waykit `agent-copy`, `profile-docs` and `profile-prose-lint` when rewriting narrative or Diátaxis pages.

If you only keep the Cursor skill path and a global gitignore covers `.cursor/`, force-add it: `git add -f .cursor/skills/<product>-docs/SKILL.md`. Kit-owned Waykit voice lives at `skills/agent-copy/references/voice-waykit.md`.

Replace every `<…>` placeholder. Delete sections the product does not need.

```markdown
---
name: <product>-docs
description: >-
  Rewrites <Product> documentation and product copy using Diátaxis and the
  <Product> tone. Use when editing <Product> tutorials, how-tos, reference,
  explanation, UI microcopy, errors or docs under docs/.
disable-model-invocation: false
---

# <Product> documentation and voice

Load Waykit `profile-docs`, `profile-prose-lint` and `agent-copy`. This skill is
the <Product> calibration.

<Product> speaks like <one sentence: who is talking to whom>.

## Tone

| Dimension | Target |
| --- | --- |
| Pragmatism vs academicism | <e.g. 80% pragmatic. Commands and screens over theory> |
| Confidence vs humility | <e.g. Direct. State the fact. Do not call a step easy> |
| Formality vs casualness | <e.g. Pragmatic professional. No corporate jargon> |
| Distance vs partnership | <e.g. Peer practitioner explaining a reliable tool> |

| Surface | Write |
| --- | --- |
| Feature | <one concrete capability sentence> |
| Prerequisite | <requirement line> |
| Error | Failure, location, remediation. No "Oops" or "Sorry" |
| Procedure | Actor, action, condition, result |
| Empty state | Missing condition and next action |

## Public lead

Ordered jobs the homepage / README lead must cover. Each job is a sentence.
Do not name tools or formats the reader did not ask for in this lead.

1. <Job 1 + mechanism>
2. <Job 2 + mechanism>
3. <Job 3 + mechanism>

Generate / open / export: use the verb the product actually does. Sister
products stay out of this lead except a single relationship sentence on a
dedicated family page.

## Where pages live

| Quadrant | Path | Site route |
| --- | --- | --- |
| Tutorial | `docs/tutorials/` | `/tutorials/...` |
| How-to | `docs/how-to/` | `/how-to/...` |
| Reference | `docs/reference/` | `/reference/...` |
| Explanation | `docs/explanation/` | `/explanation/...` |

Leave ADRs, PRDs, plans and generated reports outside these folders.

## Glossary (optional)

| Term | Meaning |
| --- | --- |
| <Canonical name> | <definition; keep UI and docs aligned> |
```

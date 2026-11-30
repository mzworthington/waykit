---
name: profile-prose-lint
description: >-
  Adds docs lint for Markdown: Vale prose (Google style, condescension,
  hyperbole, directness) plus markdownlint structure (blank lines around
  headings/fences/lists), a versioned pre-commit hook, and a pull-request
  check. Use when setting up Vale, markdownlint, MD022, prose lint, tone
  lint, docs quality gates, or style rules for documentation.
kind: profile
phase: stack
triggers:
  - vale
  - prose lint
  - docs lint
  - markdownlint
  - markdown lint
  - MD022
  - blank lines around headings
  - style guide
  - filler words
  - tone lint
  - condescension
  - hyperbole
  - documentation quality gate
depends-on:
  - profile-docs
  - profile-pipeline
  - agent-pre-commit
tools:
  - read
  - write
disable-model-invocation: false
---

# Docs lint profile (Vale + markdownlint)

Install Vale for tone and markdownlint-cli2 for structure so documentation fails in git, not in review comments weeks later. Pair with [profile-docs](../profile-docs/SKILL.md) for Diátaxis shape. Copy the files in [references/](references/) and adapt names. Do not hard-code a product.

## Layout

| File | Role |
| --- | --- |
| `.vale.ini` | Styles, packages, which globs use which styles |
| `.github/styles/Custom/` | Project existence rules (committed) |
| `.github/styles/config/vocabularies/<Project>/accept.txt` | Product names and domain terms (committed) |
| `.github/styles/<Package>/` | Downloaded by `vale sync` (gitignored) |
| `.markdownlint-cli2.jsonc` | Structural rules (MD022 and friends) |

## Rules

1. Start from [references/vale.ini](references/vale.ini), [Condescending.yml](references/Condescending.yml), [Hyperbole.yml](references/Hyperbole.yml), and [Directness.yml](references/Directness.yml).
2. Copy [references/markdownlint-cli2.jsonc](references/markdownlint-cli2.jsonc) to the repo root. Keep MD013/MD024/MD033 off unless the project wants them.
3. Before writing Markdown, load [references/markdown-structure.md](references/markdown-structure.md) (blank lines around headings, fences and lists).
4. Add a vocabulary for product names, identifiers, and domain terms before turning on Google spelling.
5. Run `vale sync` after install. Commit custom styles. Do not commit downloaded packages.
6. Put the hook in the repo's versioned hook path (`.husky/pre-commit` or `.githooks/`). Do not write `.git/hooks`: that copy is local and disappears on clone. Snippet: [references/pre-commit.sh](references/pre-commit.sh) (Vale + markdownlint-cli2).
7. If Vale or markdownlint-cli2 is not on `PATH`, the local hook warns and continues. CI must still fail. Pin both in the project toolchain when one exists.
8. Scope `Google` / `Custom` and markdownlint globs to Diátaxis (or blog) trees when the existing corpus would fail the gate. Widen after that corpus is clean. Exclude generated reports and archives.
9. Pull-request workflow: [references/lint-docs.yml](references/lint-docs.yml). Match the repo's checkout action major version. Vale uses `fail_on_error`. Both jobs need `contents: read`; Vale also needs `pull-requests: write` for review comments.
10. Vale `MinAlertLevel = suggestion` means suggestions fail the scoped paths. Do not lower it to hide a dirty tree; narrow the glob instead.

## Check

```bash
vale sync
vale docs/tutorials docs/how-to docs/reference docs/explanation
markdownlint-cli2 "docs/**/*.md"
```

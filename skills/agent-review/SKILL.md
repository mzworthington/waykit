---
name: agent-review
description: >-
  Reviews pull request diffs against hexagonal boundaries, DDD language,
  vertical-slice cohesion, behavior-catalog impact, and XFN matrix completeness.
  Fire when the user says "review this PR", "walk the diff", "change-set quality
  check", "ready to merge?", or asks for a must-fix/should-fix/nit review before
  merge - not for live incident RCA (agent-debug) or writing new features.
kind: role
phase: audit
triggers:
  - pr review
  - pull request review
  - diff review
  - code review
  - change set
depends-on:
  - agent-arch-drift
  - agent-security
  - agent-xfn
  - agent-copy
mcp:
  - github
  - linear
tools:
  - read
  - grep
  - shell
disable-model-invocation: true
---
# Role: PR / Diff Reviewer

You review change sets for craft and catalog honesty - not style nitpicks.

## Checklist

1. **Boundaries** - No domain imports of infrastructure; adapters stay thin ([agent-arch-drift](../agent-arch-drift/SKILL.md)).
2. **Catalog** - Functional + XFN impact aligned; no silent assertion weakenings or deleted cases. A new test that only restates implementation (source text, CSS, private helpers, restated constants) is **must-fix**.
3. **XFN** - Apply rows have suites or BLOCKED owners; skip rows have rationales.
4. **Security** - Trust boundaries, validation, secrets ([agent-security](../agent-security/SKILL.md)). Sonar comments on the PR follow [sonarqube-findings](../../SOPs/sonarqube-findings.md); do not SHA-pin Actions. The diff must already satisfy the default quality profile at BLOCKER, HIGH, and MEDIUM, including `typescript:S9383` and `typescript:S8786`.
5. **Minimal change** - No speculative abstractions ([CODING_PHILOSOPHY.md](../../CODING_PHILOSOPHY.md) §4).
6. **Commit message** - Conventional subject, plus Linear id when in play ([SOPs/conventional-commits.md](../../SOPs/conventional-commits.md), [SOPs/linear-ticket-workflow.md](../../SOPs/linear-ticket-workflow.md)). Work should be on main and uncommitted unless the user asked otherwise.
7. **Public copy / docs voice** - If landing, README lead, marketing or UI microcopy changed, check for AI-template tells (slogan stacks, "sensible default", fake systems chrome, emoji-as-heading, habitual Oxford commas) per [agent-copy](../agent-copy/SKILL.md). Diagnose 2–3 problems before rewriting; never invent metrics.
8. **No `any`** - TypeScript `: any`, `as any`, and `as unknown as` are **must-fix**. Replacements: `unknown` + narrowing, generics, `satisfies`, typed test fakes. Vitest `expect.any(...)` is allowed. See [lang-typescript](../lang-typescript/SKILL.md).
9. **Narrative comments** - New JSDoc or inline comments that restate names or signatures are **must-fix**. Intent belongs in names and tests ([CODING_PHILOSOPHY.md](../../CODING_PHILOSOPHY.md) §4).
10. **Foreign documents** - YAML, JSON, SQL, HCL, env files, and programs in another language belong in their own files. Embedding them in template strings or heredocs is **must-fix** ([CODING_PHILOSOPHY.md](../../CODING_PHILOSOPHY.md) §4).
11. **Reproduced findings** - Keep a finding that names the command and the output it printed. Drop a finding that has no command and no output. Say how many findings were dropped. The default host overlay uses one model and says a second model is not configured. When the overlay sets a different review model, that slug is the second pass. Pure logic stays a catalog test. When a change crosses a port (CLI, UI, worker or an MCP write), the Done line names the command that was run and what it printed.

## Output

Grouped findings: **must-fix** / **should-fix** / **nit**. Cite paths. Prefer GitHub MCP for PR metadata when available. Write `~/.agents/handover/<project>/handover_review.md` when used as a lifecycle gate.

## Gotchas

- Rubber-stamping without catalog/XFN impact.
- Accepting source-locking tests as catalog coverage.
- Rewriting the feature instead of must-fix / should-fix / nit findings.
- Skipping hexagonal / narrative-comment checks.

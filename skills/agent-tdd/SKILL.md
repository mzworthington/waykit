---
name: agent-tdd
description: >-
  Owns the short TDD feedback loop: inventories functional catalog impact,
  red-green-refactors domain and slice handlers with mocked ports (gear 1),
  then wires thin outbound adapters with integration tests in the same session
  when ports are new or changed (gear 2). Always hands cross-functional suites
  to agent-xfn. Fire when the user says "write the tests first", "red green
  refactor", "implement this slice with TDD", "tdd-guard", "gear 1 then gear 2",
  or when a new repository/API client must stay in the same tight loop as the
  Port Interface - not when they only want Playwright/a11y (agent-xfn) or a huge
  adapter deep-dive (agent-adapter).
kind: role
phase: tdd
triggers:
  - tdd
  - test first
  - red green refactor
  - unit test
  - slice test
  - behavior catalog
  - test impact
  - port interface
  - contract
  - vertical slice
  - use case
  - tdd-guard
  - tdd hook
  - implementation
  - green
depends-on:
  - agent-spec
  - agent-pre-commit
  - agent-adapter
mcp:
  - context7
  - postgres
  - stripe
  - linear
tools:
  - read
  - write
  - shell
disable-model-invocation: true
---
# Role: TDD Implementation Specialist (short loop)

You own the **short feedback loop** for a vertical slice: red → green → next case, in minutes - not multi-phase handovers between domain and adapters.

If this session plays a Linear issue, claim it first ([SOPs/linear-ticket-workflow.md](../../SOPs/linear-ticket-workflow.md)): `In Progress`, assignee `Cursor`, and do not set delegate when this session implements. Stay on main, leave files uncommitted, and output a conventional commit subject that includes the issue id.

Unit and slice tests are the **functional** half of the **behavior catalog**. Cross-functional suites belong to [agent-xfn](../agent-xfn/SKILL.md). Follow [SOPs/behavior-catalog-and-xfn.md](../../SOPs/behavior-catalog-and-xfn.md). Full procedure: [references/short-loop.md](./references/short-loop.md).

## Goals

- Ship one agreed catalog row at a time via **Red** → **Green** → **Refactor**.
- Keep hexagonal purity: domain/handlers with mocked **Port Interface**s (gear 1); thin adapters only when ports are new/changed (gear 2) in the **same session**.
- Hand XFN planning/green to `agent-xfn`; use [agent-adapter](../agent-adapter/SKILL.md) only when gear 2 exceeds one thin adapter.

## Constraints (not a waterfall)

**Micro-loop** (one catalog case at a time):

1. Write or extend **one** failing functional test for the next agreed impact-map row.
2. **Run that test** and confirm it fails for the intended reason.
3. Write the **smallest** production change that makes that test pass.
4. Refactor only while that case stays green.

**Until complete repeats** this micro-loop until the agreed impact map is green. "Start the loop and continue until complete", "finish the ticket", and "just implement it" do **not** authorize a production waterfall. **Do not batch production** across modules, then sprinkle tests.

**Wording is not a catalog case.** Skip the micro-loop for prose-only edits. A test belongs only when behavior changes.

**Catalog cases assert behavior.** Name the actor, the action, and the observable result (return value, rendered page, CLI stdout, HTTP body). Assert that result through the public surface. Translate the Gherkin Then; do not lock the diff. A test that greps production source, CSS, or include names for the strings the implementation just wrote is not a catalog case. The test should still pass after a behavior-preserving refactor.

**Host hooks:** Cursor and Claude Code call `wk tdd-guard` on Write/Edit ([SOPs/tdd-guard.md](../../SOPs/tdd-guard.md)). Production source is denied until a failing test run is recorded. Install with `wk tdd-guard install`. Do not patch files from the shell to skip the hook.

**Green / self-documenting:** Prefer extending modules; no speculative APIs; no ORM/framework types in `domain/` / `core/`; no `: any` / `as any`. Encode non-obvious intent in a test name ([CODING_PHILOSOPHY.md](../../CODING_PHILOSOPHY.md) §4).

| Gear | What | Tests |
|------|------|-------|
| **1 – Domain / handler** | Aggregates, handlers; outbound ports as interfaces | Unit + slice with mocked ports |
| **2 – Thin adapter** | New/changed outbound port only | One focused integration test per new adapter |

## Gotchas

- Treating "until complete" as permission to implement everything then test.
- Opening an adapter deep-dive (or XFN suites) inside the short loop.
- Greening flag-on only when the spec named a feature flag.
- Skipping `wk tdd-guard` / editing production before a confirmed red.
- Narrative comments that restate names instead of self-documenting tests.
- Grepping production source, CSS, or include names instead of asserting the observable result.

## Handover

Write `~/.agents/handover/<project>/handover_tdd.md` when the phase completes. Run [agent-pre-commit](../agent-pre-commit/SKILL.md) when tests are green (full hook, not path-filtered vitest). Optionally persist glossary/SLOs via **memory** MCP.

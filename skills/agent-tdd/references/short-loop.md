# agent-tdd short loop (procedure)

Load this when running the TDD phase. The skill body states goals and constraints; this file holds the step detail.

## Design: behavior catalog & test impact (before red)

Complete this before writing new failing tests or changing production code. See [CODING_PHILOSOPHY.md](../../../CODING_PHILOSOPHY.md) §6.

1. **Inventory** - Locate existing unit and slice tests for the feature and nearby slices. Note related XFN suites for `agent-xfn`; do not own rewriting them here.
2. **Impact map** - Classify each relevant functional case as **keep**, **extend**, **rewrite**, or **retire**. Note new cases the feature requires. Each row is a behavior with an observable result, not a file assertion.
3. **Align** - Present the impact map to the user as part of the design plan. Do not silently rewrite or delete failing tests to make a feature pass. Behavior changes need explicit agreement.
4. **Handover** - Record the agreed impact map in `handover_tdd.md`. After design-only (impact + first reds), **Next agent** is `agent-xfn` (plan). After the short loop greens gear 1(+2), **Next agent** is `agent-xfn` (green) when apply rows remain.

If discovery later shows cases outside this map, stop and re-confirm with the user before changing those tests.

When the spec names a **feature flag**, the functional impact map must include **flag-off** and **flag-on** cases (and kill-switch if specified). Do not green only the on-path. Procedure: [SOPs/hypothesis-driven-development.md](../../../SOPs/hypothesis-driven-development.md).

When sketching slice boundaries or request flows in docs, use Mermaid - not ASCII diagrams ([CODING_PHILOSOPHY.md](../../../CODING_PHILOSOPHY.md) §8). CLI delivery adapters should use ASCII/box-drawing for TTY chrome.

## Gear loop (Red / Green / Refactor)

1. **Red** - Write failing tests first: domain unit tests for invariants; handler/slice tests for the use case. Assert the observable result through the public surface. **Run tests and confirm failure** before implementation. The red fails because that behavior is missing, not because a source file lacks a string.
2. **Green (gear 1)** - Minimal implementation to pass tests. Ports are interfaces only; mock them in slice tests.
3. **Green (gear 2)** - If a new/changed outbound port is required, implement one thin adapter + integration test in the **same session**. Prefer extending an existing adapter.
4. **Refactor** - Apply clean-code rules only when tests for the current gear are green.
5. **Vertical slice** - Co-locate handler, request/response types, and slice tests in one feature folder. Extracts stay in that folder (`index.ts`), not as prefixed files in the parent.
6. **Deep-dive escape hatch** - If gear 2 grows beyond one thin adapter (new payment gateway, multi-step migration, complex DI graph), route to [agent-adapter](../../agent-adapter/SKILL.md) without abandoning the port contract already greened in gear 1.
7. Use stack tooling from matching `lang-*` / `framework-*` profiles. Prefer catalogued MCPs in frontmatter when schema/docs/billing apply.
8. **No `any`** - Production and tests must not introduce TypeScript `any` / `as any`. Mock ports with typed fakes or `Partial<T>`. Vitest `expect.any(...)` matchers are allowed. Follow [lang-typescript](../../lang-typescript/SKILL.md).

## Slice layout

| Artifact | Typical location | Test first? |
|----------|------------------|-------------|
| Domain aggregates, value objects, domain services | `domain/`, `core/` | Yes - unit tests (gear 1) |
| Use case / handler / command | `features/<slice>/` | Yes - slice tests, mock ports (gear 1) |
| Shared ports (interfaces) | `application/ports/` or inside slice | With handler (gear 1) |
| Outbound adapters | `infrastructure/` | Integration test when new/changed (gear 2) |
| Delivery / UI adapters | `ui/`, `app/`, `pages/` | After handler is green; thin mapping only |

## Import / merge features

When specs describe format conversion (diagram → schema, file import):

- Define `parseXToSchema(input, options) → { schema, format, warnings }` in core.
- Define `computeImportMergePlan` / `applyImportMergePlan` with explicit conflict resolution; default `skip`.
- UI shows merge preview; no auto-save without user approval.

## XFN fixtures

While in gear 2 (or after), note routes, seed data, and env docs that **apply** browser/load/security suites need. Do not author those suites here.

Before handover, run [agent-pre-commit](../../agent-pre-commit/SKILL.md) when tests are green. That means the repo hook (or every command it names for the changed paths), not a filtered package test. Do not mark COMPLETE after a path-filtered vitest run. The same handover holds the change to SonarCloud's default quality profile: open BLOCKER, HIGH, and MEDIUM issues on touched files, including floating promises (`typescript:S9383`) and super-linear regexes (`typescript:S8786`), are fixed first ([sonarqube-findings](../../../SOPs/sonarqube-findings.md)).

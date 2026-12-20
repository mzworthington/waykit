---
name: lang-go
description: >-
  Enforces idiomatic Go, hexagonal layout with interfaces at boundaries,
  vertical-slice feature packages, and table-driven tests. Fire when writing or
  reviewing Go services, when the user mentions go.mod, go test, golangci, or
  "interfaces at the edge" in a Go repo.
kind: profile
phase: stack
triggers:
  - golang
  - go mod
  - go test
depends-on: []
tools:
  - read
  - write
  - shell
disable-model-invocation: false
---
# Go Coding Philosophy

Apply these rules strictly when writing Go. Waykit hexagonal / clean-code rules win on structure ([CODING_PHILOSOPHY.md](../../CODING_PHILOSOPHY.md) §4).

## Architecture

- **Interfaces at the edge** - Define small interfaces where used (often in the consumer package); keep domain packages free of DB/HTTP driver imports.
- **Domain purity** - Business rules in `internal/domain` (or equivalent) without ORM/HTTP frameworks.
- **Vertical slices** - Feature packages own handlers and tests; shared domain types stay thin. Co-locate handler + port fakes + table tests under the feature; do not invent a parallel `pkg/services` tree for new work.
- **Composition root** - Wire adapters in `cmd/` or `internal/app` only. Domain and feature packages receive interfaces as arguments; they do not construct global clients.
- **Invalid states** - Prefer closed enums / typed IDs over stringly APIs and boolean flag soup.

## Language (always on)

- **Errors** - Wrap with context (`fmt.Errorf("…: %w", err)`); map to transport errors only in adapters.
- **Concurrency** - Prefer clarity over clever channel graphs; cancel via `context.Context`.
- **No narrative comments** - Names and tests document why ([CODING_PHILOSOPHY.md](../../CODING_PHILOSOPHY.md) §4). Do not add comments that restate the identifier.
- **Packages** - One clear job per package; avoid `util` / `common` dumping grounds. Export only what other packages need.
- **Context** - `context.Context` is the first parameter on I/O and handler entrypoints. Never store it in a struct field.

## Testing defaults

| Layer | Default |
|-------|---------|
| Unit / slice | `go test` table-driven tests |
| Browser E2E | Playwright against UI if present |
| Accessibility | axe on UI when present; otherwise skip |
| Security regression | Handler-level authz/abuse tests |
| Load / performance | k6 |

## Anti-patterns

| Refuse | Do instead |
|--------|------------|
| Implementation before a failing test | Red → green → next case |
| SQL / HTTP / gRPC types in `internal/domain` | Small consumer-side interfaces + adapter |
| God `pkg/utils` with unrelated helpers | Feature-local helpers or a named domain package |
| Panic for recoverable business failure | Return `error`; wrap with `%w` |
| Ignoring `context.Context` on I/O | Thread `ctx` as the first parameter |
| Clever multi-select channel orchestration | Sequential clarity; cancel via `ctx` |
| Global mutable clients / `init()` wiring | Composition root in `cmd/` |
| Comments that restate the identifier | Rename; pin *why* in a table-driven test |
| Coverage % as the goal | Behavior catalog cases |
| Tests that assert source text, private helpers, or restated constants | Assert the public result a caller or reader can observe |

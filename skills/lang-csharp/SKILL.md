---
name: lang-csharp
description: >-
  Enforces C# language conventions, DDD-friendly records and classes, vertical-
  slice feature folders, nullable reference safety, and constructor injection.
  Use when writing or reviewing C# source, .cs files, or .csproj projects.
kind: profile
phase: stack
triggers:
  - csharp
  - c#
  - csproj
  - record
depends-on: []
tools:
  - read
  - write
  - shell
disable-model-invocation: false
---
# C# Coding Philosophy

Apply these rules strictly when writing C# code. Waykit hexagonal / clean-code rules win on structure ([CODING_PHILOSOPHY.md](../../CODING_PHILOSOPHY.md) §4). ASP.NET delivery patterns live in the matching `framework-*` skill when present.

## Architecture

- **Modern standards** - C# 12+ (records, pattern matching, file-scoped namespaces, primary constructors where appropriate).
- **Domain purity (DDD)** - Rich domain model in core; no framework or persistence attributes on domain types.
- **Value objects** - Use `record` or `readonly struct` for value objects, boundary DTOs, and domain events.
- **Vertical slices** - Package by feature (`Orders.Submit`, `Import.Diagram`) not only by layer (`Services`, `Repositories`). Co-locate handler, contracts, and tests under the feature folder.
- **Ports** - Driven ports are interfaces owned by the application/domain side. Composition root (`Program.cs` / DI module) binds adapters.
- **Dependency injection** - Constructor injection only. No service locator or field injection.
- **Invalid states** - Prefer enums, records, and required members over nullable flag soup and stringly APIs.

## Language (always on)

- **Null safety** - `#nullable enable` globally; treat nullability warnings as errors.
- **No narrative comments** - Names and tests document why ([CODING_PHILOSOPHY.md](../../CODING_PHILOSOPHY.md) §4). Do not add XML docs that restate the signature.
- **Async** - `async` only for I/O. Pass `CancellationToken` through; do not drop it at the handler boundary.
- **Exceptions** - Domain failures are typed results or domain exceptions mapped in adapters; do not leak EF/SQL exceptions to HTTP clients.

## Testing defaults

Prefer project-existing tools; otherwise these defaults for [agent-tdd](../agent-tdd/SKILL.md) / [agent-xfn](../agent-xfn/SKILL.md):

| Layer | Default |
|-------|---------|
| Unit / slice | xUnit |
| API / browser E2E | `WebApplicationFactory<T>` for HTTP; Playwright when a UI exists |
| Accessibility | axe on UI surfaces when present; otherwise skip with rationale |
| Security regression | xUnit authz/abuse cases; OWASP ZAP only if CI already has it |
| Load / performance | NBomber (or k6 if already standardized) |

## Anti-patterns

| Refuse | Do instead |
|--------|------------|
| Implementation before a failing test | Red → green → next case |
| EF / ASP.NET attributes on domain types | Pure records/classes; map in adapters |
| Layer-only folders (`Services`, `Repositories`) for new features | Vertical slice (`Orders.Submit`) |
| Service locator / `IServiceProvider.GetRequiredService` in handlers | Constructor injection |
| Field `[Inject]` / property injection | Primary constructor or ctor parameters |
| Nullable disabled or warnings ignored | `#nullable enable`; treat warnings as errors |
| Anemic domain + god `*Service` | Behavior on aggregates; thin handlers |
| XML docs that paraphrase the signature | Rename; pin *why* in an xUnit case |
| Coverage % as the goal | Behavior catalog cases |
| Tests that assert source text, private helpers, or restated constants | Assert the public result a caller or reader can observe |

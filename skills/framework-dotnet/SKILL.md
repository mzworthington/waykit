---
name: framework-dotnet
description: >-
  Applies .NET 8/9+ platform patterns, ASP.NET Core delivery, EF Core adapter
  separation, MediatR-style handlers, and xUnit integration testing. Use in
  ASP.NET Core, Minimal API, Web API, EF Core, or .NET backend codebases.
kind: profile
phase: stack
triggers:
  - dotnet
  - .net
  - aspnetcore
  - asp.net
  - ef core
  - entity framework
  - mediatr
  - xunit
  - webapplicationfactory
depends-on:
  - lang-csharp
tools:
  - read
  - write
  - shell
disable-model-invocation: false
---
# .NET Framework Gold Standards

Apply these rules strictly when writing .NET application code:

## 1. Hexagonal layers & vertical slices

- **Endpoints** - One route or controller action per slice; validate input, delegate to a single handler, map responses. No business logic at the HTTP edge.
- **Handlers** - One handler per feature (`SubmitOrderHandler`), not god-class `*Service` facades.
- **Persistence** - EF Core and external I/O strictly in adapters. Domain uses port interfaces only.

## 2. Dependency injection

- Constructor injection only via `IServiceCollection` / `WebApplicationBuilder`.
- Register handlers and adapters explicitly; avoid ambiguous lifetimes.

## 3. EF Core and domain purity

- No EF attributes on domain objects. Use `IEntityTypeConfiguration<T>` in infrastructure.
- Map between persistence models and domain types in repository implementations.
- Avoid lazy-loading traps and unbounded includes.

## 4. Validation & errors

- FluentValidation or data annotations on request DTOs at the adapter boundary.
- `IProblemDetailsService` or middleware for RFC 7807 Problem Details. No internal exception leakage.

## 5. Testing

- xUnit for domain and handler tests; no `WebApplicationFactory` for pure logic.
- `WebApplicationFactory<T>` or integration test projects for HTTP and adapter boundaries only.

### XFN defaults

Owned by [agent-xfn](../agent-xfn/SKILL.md); prefer repo tools if present:

- **API / browser E2E** - `WebApplicationFactory<T>` for HTTP; Playwright when a UI is served.
- **Accessibility** - axe on UI surfaces when present; otherwise skip with rationale.
- **Security regression** - Authz denial and abuse cases around endpoints/handlers.
- **Load** - NBomber (or k6) against critical endpoints when SLOs exist.

## Anti-patterns

| Refuse | Do instead |
|--------|------------|
| Implementation before a failing test | Red → green → next case |
| Business logic in Minimal API lambdas / controllers | Validate → single MediatR-style handler → map response |
| EF Core attributes on domain entities | `IEntityTypeConfiguration<T>` in infrastructure |
| Returning DbContext entities from endpoints | Map persistence models to domain/DTOs in the EF Core Adapter |
| God-class `*Service` facades | One handler per feature (`SubmitOrderHandler`) |
| Ambiguous DI lifetimes / service-locator `GetService` in handlers | Explicit `IServiceCollection` registrations; constructor injection |
| Lazy-loading / unbounded `Include` graphs | Explicit projections; controlled includes at the adapter |
| Raw exception messages leaking to clients | `IProblemDetailsService` / middleware → RFC 7807 |
| `WebApplicationFactory` for pure domain tests | xUnit on handlers/domain; factory only for HTTP/adapters |
| Validation annotations on domain aggregates | FluentValidation or annotations on request DTOs at the edge |
| Tests that assert source text, private helpers, or restated constants | Assert the public result a caller can observe |

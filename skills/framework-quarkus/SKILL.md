---
name: framework-quarkus
description: >-
  Applies Quarkus RESTEasy Reactive, vertical-slice resources and handlers,
  Panache repository pattern, CDI injection, and GraalVM reflection registration.
  Use in Quarkus, RESTEasy Reactive, or native-image projects.
kind: profile
phase: stack
triggers:
  - quarkus
  - resteasy
  - panache
  - graalvm
  - native image
depends-on:
  - lang-java
tools:
  - read
  - write
  - shell
disable-model-invocation: false
---
# Quarkus Framework Gold Standards

Apply these rules strictly when writing Quarkus application code:

## 1. Hexagonal layers & vertical slices

- **REST endpoints** - One resource method per slice; validate, call handler, map DTOs.
- **Handlers** - Application-layer handlers per feature, co-located in feature packages.
- **Panache** - `PanacheRepository<T>` in infrastructure only. No Quarkus types in domain core.

## 2. CDI

- Constructor injection. Explicit scopes (`@ApplicationScoped`, `@RequestScoped`).

## 3. Native / GraalVM

- `@RegisterForReflection` for serialized/reflected types (DTOs, custom exceptions).
- Avoid static initializers that assume runtime-only information.

## 4. Validation & errors

- Jakarta Bean Validation on REST resources.
- `ExceptionMapper<T>` for consistent RFC 7807-style errors at the boundary.

## 5. Testing

- JUnit 5 + Mockito for domain (no `@QuarkusTest` for pure logic).
- `@QuarkusTest` + `@InjectMock` for REST and DB integration.
- `@QuarkusIntegrationTest` for native binary verification.

### XFN defaults

Owned by [agent-xfn](../agent-xfn/SKILL.md); prefer repo tools if present:

- **API / browser E2E** - REST Assured / `@QuarkusTest` HTTP; Playwright when a UI is served.
- **Accessibility** - axe on UI surfaces when present; otherwise skip with rationale.
- **Security regression** - Quarkus security authz denial and abuse cases.
- **Load** - Gatling (or k6) against critical endpoints when SLOs exist.

## Anti-patterns

| Refuse | Do instead |
|--------|------------|
| Implementation before a failing test | Red → green → next case |
| Business rules inside REST resource methods | Thin resource → feature handler → map DTOs |
| `PanacheEntity` / Panache types in domain core | `PanacheRepository<T>` only in infrastructure adapters (Panache Repository) |
| Field injection / ambiguous CDI scopes | Constructor injection; explicit `@ApplicationScoped` / `@RequestScoped` |
| Missing `@RegisterForReflection` on DTOs for native | Register serialized/reflected types for GraalVM |
| Static initializers that assume JVM-only runtime | Native-safe init; avoid classpath tricks that break native image |
| Leaking internal exceptions to HTTP clients | `ExceptionMapper<T>` with RFC 7807-style Problem Details |
| `@QuarkusTest` for pure domain unit tests | JUnit 5 + Mockito; Quarkus test for REST/DB edges |
| Fat resource classes owning persistence | Vertical-slice packages; repository behind a port |
| Skipping Bean Validation on inbound payloads | Jakarta Validation on REST resource parameters/DTOs |
| Tests that assert source text, private helpers, or restated constants | Assert the public result a caller can observe |

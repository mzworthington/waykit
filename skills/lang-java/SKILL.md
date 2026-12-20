---
name: lang-java
description: >-
  Enforces Java 21+ patterns, DDD-friendly records and POJOs, vertical-slice
  feature packages, and constructor injection. Use when writing or reviewing
  Java code, Maven/Gradle projects, JUnit tests, or Spring/Quarkus backends.
kind: profile
phase: stack
triggers:
  - java
  - junit
  - maven
  - gradle
  - record
depends-on: []
tools:
  - read
  - write
  - shell
disable-model-invocation: false
---
# Java Coding Philosophy

Apply these rules strictly when writing Java code. Waykit hexagonal / clean-code rules win on structure ([CODING_PHILOSOPHY.md](../../CODING_PHILOSOPHY.md) §4). Spring/Quarkus delivery lives in the matching `framework-*` skill when present.

## Architecture

- **Modern standards** - Java 21+ (pattern matching, records, virtual threads where appropriate).
- **Domain purity (DDD)** - Domain entities are pure POJOs with behavior on aggregates. No Spring, Jakarta, JPA, or Jackson annotations in core.
- **Value objects** - Use `record` for value objects, DTOs at boundaries, and domain events.
- **Vertical slices** - Package by feature (`orders.submit`, `import.diagram`) not only by layer (`service`, `repository`). Co-locate handler, ports, and tests under the feature package.
- **Ports** - Driven ports are interfaces in the application/domain side. Composition root (Spring `@Configuration` / Quarkus producers) binds adapters only.
- **Dependency injection** - Constructor injection only. No `@Autowired` on fields.
- **Invalid states** - Prefer enums and sealed types over boolean flags and stringly APIs.

## Language (always on)

- **No narrative comments** - Names and tests document why ([CODING_PHILOSOPHY.md](../../CODING_PHILOSOPHY.md) §4). Do not add Javadoc that restates the signature.
- **Null policy** - Prefer `Optional` only at return boundaries where absence is real; do not wrap every field. Use JSpecify / toolchain nullness when the repo already has it.
- **Concurrency** - Prefer virtual threads for blocking I/O adapters when on Java 21+; keep domain logic free of thread pools and reactive types unless the repo already standardized on them.
- **Exceptions** - Translate persistence/HTTP failures in adapters; do not leak JPA/`SQLException` through use-case APIs.

## Testing defaults

Prefer project-existing tools; otherwise these defaults for [agent-tdd](../agent-tdd/SKILL.md) / [agent-xfn](../agent-xfn/SKILL.md):

| Layer | Default |
|-------|---------|
| Unit / slice | JUnit 5 + Mockito |
| API / browser E2E | REST Assured for APIs; Playwright when a UI exists |
| Accessibility | axe on UI surfaces when present; otherwise skip with rationale |
| Security regression | JUnit authz/abuse cases; OWASP ZAP only if CI already has it |
| Load / performance | Gatling (or k6 if already standardized) |

## Anti-patterns

| Refuse | Do instead |
|--------|------------|
| Implementation before a failing test | Red → green → next case |
| Spring / JPA / Jackson annotations in domain | Pure POJOs/records; map at the adapter |
| Layer-only packages (`service`, `repository`) for new features | Feature packages (`orders.submit`) |
| `@Autowired` on fields | Constructor injection |
| Anemic entities + god `*Service` | Behavior on aggregates; thin application services |
| Mutable DTOs shared across request, entity, and response | Inbound record → handler → outbound record |
| Javadoc that paraphrases the method name | Rename; pin *why* in a JUnit case |
| Mockito for every collaborator | Prefer fakes of ports; mock only awkward boundaries |
| Coverage % as the goal | Behavior catalog cases |
| Tests that assert source text, private helpers, or restated constants | Assert the public result a caller or reader can observe |

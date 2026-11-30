---
name: lang-rust
description: >-
  Coding standards and idiom profile for Rust. Enforces memory safety, explicit
  ownership and borrowing, zero-cost abstractions, robust Result/Option error handling,
  Clippy lint hygiene, and Cargo workspace layout.
kind: profile
triggers:
  - rust
  - cargo
  - rs
  - clippy
  - ownership
  - borrow checker
depends-on: []
tools:
  - read
  - write
disable-model-invocation: false
---
# Profile: Rust Language Coding Standards

This profile defines strict quality, memory safety, and architectural standards for Rust codebases. Waykit hexagonal / clean-code rules win on structure ([CODING_PHILOSOPHY.md](../../CODING_PHILOSOPHY.md) §4).

## Architecture

- Organize domain entities, value objects, and ports inside domain modules (`src/domain/`).
- Driven ports are traits defined where used (or in `domain`/`application`); adapters live outside and depend inward.
- Prefer vertical-slice modules for capabilities (`src/features/<capability>/`) when greenfield; match an existing crate map when one exists.
- Keep unsafe code (`unsafe { ... }`) strictly isolated and minimal. `# Safety` on `unsafe` is required; do not add other comments that restate names ([CODING_PHILOSOPHY.md](../../CODING_PHILOSOPHY.md) §4).
- Composition root (`main`, binary crate, or `app` module) wires adapters; domain crates do not construct clients.

## Core Directives

1. **Ownership & Borrowing**:
   - Prefer immutable references (`&T`) by default.
   - Limit mutable references (`&mut T`) to isolated scopes.
   - Avoid unnecessary cloning (`.clone()`) on hot paths; prefer borrowing or lifetimes (`'a`) when lifetime semantics remain clean and readable.

2. **Error Handling**:
   - Use `Result<T, E>` for recoverable errors and `Option<T>` for missing values.
   - Do NOT use `.unwrap()` or `.expect()` in production application code. Use `?` operator propagation or explicit pattern matching (`match`, `if let`).
   - Define custom error types using `thiserror` for library boundaries and `anyhow` for top-level application binaries.

3. **Type Safety & Zero-Cost Abstractions**:
   - Leverage the Newtype pattern (`struct UserId(Uuid);`) to prevent primitive obsession.
   - Express domain state transitions through the type system (e.g. Typestate pattern).
   - Prefer iterator chains (`map`, `filter`, `fold`) over explicit index loops when intent is clearer.

4. **Code Structure & Architecture**:
   - Organize domain entities, value objects, and ports inside domain modules (`src/domain/`).
   - Keep unsafe code (`unsafe { ... }`) strictly isolated and minimal. `# Safety` on `unsafe` is required; do not add other comments that restate names ([CODING_PHILOSOPHY.md](../../CODING_PHILOSOPHY.md) §4).

5. **Linting & Tooling**:
   - Zero Clippy warnings (`cargo clippy -- -D warnings`).
   - Code formatted using standard `rustfmt` (`cargo fmt`).

## Testing defaults

Prefer project-existing tools; otherwise these defaults for [agent-tdd](../agent-tdd/SKILL.md) / [agent-xfn](../agent-xfn/SKILL.md):

| Layer | Default |
|-------|---------|
| Unit / slice | `cargo test`; table-driven modules beside the code |
| Integration | Tests under `tests/` with fakes of port traits |
| Security regression | Parser/boundary abuse cases; no `unsafe` in domain |
| Load / performance | Criterion (or existing bench harness) when changing hot paths |

## Anti-patterns

| Refuse | Do instead |
|--------|------------|
| Implementation before a failing test | Red → green → next case |
| `.unwrap()` / `.expect()` in application paths | `?`, `match`, or typed `Result` |
| ORM / HTTP client types inside `src/domain/` | Trait ports + adapter crates |
| Primitive obsession (`String` / `Uuid` everywhere) | Newtype (`struct UserId(Uuid)`) |
| Blanket `.clone()` to silence the borrow checker | Restructure lifetimes or share with `Arc` when shared ownership is real |
| `unsafe` scattered through business logic | Isolate behind a reviewed module with `# Safety` |
| Clippy warnings left green-washed | `cargo clippy -- -D warnings` |
| Comments that restate the identifier | Rename; pin *why* in a `cargo test` |
| Coverage % as the goal | Behavior catalog cases |

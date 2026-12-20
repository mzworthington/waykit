---
name: framework-express
description: >-
  Framework profile for Express.js / Node.js backend services.
  Enforces middleware chaining, strongly-typed request schemas, async error handling wrappers,
  Helmet security headers, and clean adapter integration.
kind: profile
triggers:
  - express
  - expressjs
  - express router
  - node express
  - express middleware
depends-on:
  - lang-typescript
  - profile-api
tools:
  - read
  - write
disable-model-invocation: false
---
# Profile: Express.js Backend Framework Standards

This profile defines standards for Express.js REST APIs and backend microservices.

## Core Directives

1. **Routing & Architecture**:
   - Router handlers act as thin delivery adapters. They extract DTOs, invoke application use cases / ports, and return standard HTTP responses.
   - Do NOT mix SQL/ORM logic or domain rules directly inside route handlers.

2. **Input Validation & Type Safety**:
   - Validate incoming `req.body`, `req.params`, and `req.query` using schema validation (e.g. Zod or Ajv) in a reusable validation middleware.
   - Attach strongly-typed request payloads to custom Express request interfaces.

3. **Error Handling & Middleware**:
   - Wrap async route handlers to catch rejected promises automatically (e.g., using `express-async-handler` or native async error catching in Express 5+).
   - Use a single centralized error-handling middleware (`(err, req, res, next)`) to log errors and format standardized JSON error responses.

4. **Security & Production Readiness**:
   - Use `helmet()` middleware for default security HTTP headers.
   - Use `cors()` with explicit origin whitelists.
   - Enable rate limiting (`express-rate-limit`) on public authentication and sensitive endpoints.

5. **Composition & layers**:
   - Mount routers from a composition root (`app.ts` / `createApp`). Routers import ports/handlers, not Prisma/TypeORM clients.
   - Prefer vertical slices (`features/<capability>/routes.ts`) over a single god `routes/` dump when greenfield.

## Testing (XFN defaults)

Owned by [agent-xfn](../agent-xfn/SKILL.md); prefer repo tools if present:

- **API / slice** - Supertest (or undici) against `createApp()` with faked ports; Vitest/Jest for handlers
- **Browser E2E** - Playwright when a UI is served in front of the API
- **Accessibility** - axe on UI surfaces when present; otherwise skip with rationale
- **Security regression** - Authz denial and abuse cases on auth and sensitive routes
- **Load** - k6 against critical endpoints when SLOs exist

## Anti-patterns

| Refuse | Do instead |
|--------|------------|
| SQL/ORM or domain rules in route handlers | Thin handler → use case; persistence behind a port |
| Trusting `req.body` without a schema | Zod/Ajv validation middleware before the handler |
| Unhandled async rejections crashing the process | Async wrapper or Express 5+ error propagation + central error middleware |
| Ad-hoc `res.status(…).json({ error })` in every route | Single `(err, req, res, next)` formatter |
| `cors({ origin: true })` / `*` in production | Explicit origin allowlist |
| Skipping `helmet()` on public APIs | Default security headers via `helmet()` |
| No rate limit on login/signup | `express-rate-limit` on auth and sensitive routes |
| Importing Prisma/TypeORM inside `router.get` | Bind adapters in composition root; inject into handlers |
| Giant monolithic `routes/index.ts` | Router per capability / vertical slice |
| Tests that assert source text, private helpers, or restated constants | Assert the public HTTP result a caller can observe |

---
name: framework-next
description: >-
  Applies Next.js App Router patterns with vertical-slice server actions,
  RSC-by-default, thin route adapters, and minimal client state. Use when
  working in Next.js projects, app/ directory, React Server Components,
  or server actions.
kind: profile
phase: stack
triggers:
  - next.js
  - nextjs
  - app router
  - rsc
  - server action
depends-on:
  - lang-typescript
tools:
  - read
  - write
disable-model-invocation: false
---
# Next.js Web Framework Gold Standards

Apply these rules strictly when writing Next.js (App Router) code:

- **Vertical slices** - One server action or route handler per capability; delegate to a feature handler in `features/<slice>/`, not fat route files.
- **Architecture** - `/app` is the delivery adapter (Route Adapter). Routes compose handlers/use cases only.
- **Server components by default** - RSC for data fetching. `'use client'` only at leaf nodes.
- **Data & mutations** - Fetch in RSCs with cache tags. Mutations via server actions through domain validation.
- **Client state** - Avoid global stores unless necessary. Prefer URL state and server-driven layouts.
- **Secrets** - Server-only secrets stay in Server Components, Server Actions, or Route Handlers. Never prefix secrets with `NEXT_PUBLIC_`.
- **Forms** - Prefer progressive enhancement (form + server action) over client-only mutation stacks for primary writes.

## Testing (XFN defaults)

Owned by [agent-xfn](../agent-xfn/SKILL.md); prefer repo tools if present:

- **Browser E2E** - Playwright against App Router routes; prefer `getByRole` / labels over brittle selectors.
- **Unit / slice** - Vitest for feature handlers and Zod parsers; do not boot Next for pure domain cases.
- **Accessibility** - `@axe-core/playwright` on touched pages; keep `eslint-plugin-jsx-a11y` in lint.
- **Security regression** - Authz and abuse cases around server actions and route handlers.
- **Load** - k6 against critical server actions or Route Handlers when SLOs exist.

## Anti-patterns

| Refuse | Do instead |
|--------|------------|
| Fat `page.tsx` / route files with business rules | Thin App Router adapter → `features/<slice>/` handler |
| `'use client'` at the page root for data fetching | RSC fetch by default; client only at interactive leaves |
| Client `useEffect` fetch as the primary data path | Server Component fetch + cache tags / `revalidateTag` |
| Mutations only via ad-hoc client `fetch` to Route Handlers | Server Actions with domain validation at the boundary |
| Global Redux/Zustand for server-owned data | URL state, RSC props, and server-driven layouts |
| `NEXT_PUBLIC_` for API keys or secrets | Server-only env in actions / Route Handlers |
| Skipping authz checks in server actions | Authz in the action/handler before side effects |
| Pages Router patterns in new App Router code | App Router conventions (`app/`, RSC, server actions) |
| Brittle E2E CSS selectors | Playwright `getByRole` / accessible names |
| Tests that assert page source, CSS, or restated constants | Assert the rendered or HTTP result a caller can observe |

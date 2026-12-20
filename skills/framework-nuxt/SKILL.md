---
name: framework-nuxt
description: >-
  Applies Nuxt 3 vertical-slice feature folders, SSR-safe data fetching, thin
  Nitro server routes, and limited Pinia. Fire when working in Nuxt projects or
  the user mentions useFetch, useAsyncData, Nitro, /server/api, or "SSR-safe
  composable".
kind: profile
phase: stack
triggers:
  - nuxt
  - nitro
  - usefetch
  - useasyncdata
depends-on:
  - lang-typescript
tools:
  - read
  - write
disable-model-invocation: false
---
# Nuxt.js Web Framework Gold Standards

Apply these rules strictly when writing Nuxt.js code:

- **Vertical slices** - Co-locate page, composable, and server handler per feature under `features/<name>/`; keep `/pages` and `/server` as thin adapters.
- **Architecture** - `/pages` and `/server` are delivery adapters. Business rules live in feature handlers and domain code.
- **Data fetching** - `useFetch` / `useAsyncData` with explicit keys for SSR hydration. No naked client `fetch` in `onMounted`.
- **Nitro** - Keep `/server/api` routes thin: validate (H3/Zod), call service layer, map outputs.
- **State** - `useState` for simple SSR-safe shared state; Pinia only for complex client-driven features.
- **Secrets** - Runtime secrets stay in Nitro / server routes (`useRuntimeConfig` private keys). Never expose them via public runtime config.
- **Composables** - Feature composables wrap ports/handlers; they are not a dumping ground for SQL or raw `$fetch` sprawl.

## Testing (XFN defaults)

Owned by [agent-xfn](../agent-xfn/SKILL.md); prefer repo tools if present:

- **Browser E2E** - Playwright against pages and critical flows.
- **Unit / slice** - Vitest for feature handlers and Zod parsers; mock Nitro only at the HTTP edge.
- **Accessibility** - `@axe-core/playwright` on touched pages.
- **Security regression** - Authz/abuse cases for `/server/api` and protected pages.
- **Load** - k6 against Nitro endpoints when SLOs exist.

## Anti-patterns

| Refuse | Do instead |
|--------|------------|
| Business rules in `/pages` or fat `/server/api` handlers | Thin adapters → feature handlers under `features/<name>/` |
| Naked `fetch` / `$fetch` in `onMounted` as primary load | `useFetch` / `useAsyncData` with explicit keys for SSR |
| Missing or colliding async-data keys | Stable, unique keys per resource + params |
| Pinia for every piece of shared UI state | `useState` for SSR-safe chrome; Pinia only when client complexity warrants it |
| Unvalidated Nitro body/query | H3 utilities + Zod (or equivalent) before the service call |
| Domain / DB imports inside page components | Ports and handlers; pages compose results |
| Public runtime config for secrets | Private `runtimeConfig` / server-only env |
| Duplicating the same API shape in page and Nitro without a shared type | Shared DTO / Zod schema at the boundary |
| Skipping authz on `/server/api` | Authz check in the Nitro handler before side effects |
| Tests that assert page source, CSS, or restated constants | Assert the rendered or HTTP result a caller can observe |

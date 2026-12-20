---
name: framework-react
description: >-
  Framework profile for modern React 19 single-page applications (Vite, SPA).
  Enforces clean component hierarchy, hook isolation, strict immutability, state boundaries,
  accessibility (a11y), and client adapter best practices.
kind: profile
triggers:
  - react
  - react19
  - hooks
  - vite react
  - react component
  - usecontext
depends-on:
  - lang-typescript
tools:
  - read
  - write
disable-model-invocation: false
---
# Profile: React 19 & SPA Framework Standards

This profile defines architectural and implementation standards for client-side React applications.

## Core Directives

1. **Component Separation & Cohesion**:
   - Separate presentational UI components from application state hooks and domain adapters.
   - Keep components focused on a single responsibility; extract sub-components when JSX trees exceed ~100 lines.

2. **Hook Design & Immutability**:
   - Custom hooks (`use<Feature>`) encapsulate non-UI state logic, side effects, and API integrations.
   - Treat state as strictly immutable; never mutate state objects directly. Use functional setters or immutable state helpers.
   - Keep effect dependencies precise (`useEffect`); avoid unnecessary side effects by computing derived state directly during render.

3. **State Boundaries & Performance**:
   - Keep state co-located as close as possible to where it is used. Avoid bloated global contexts.
   - Wrap dynamic async states with error boundaries and suspense loading states.

4. **Accessibility & Design System**:
   - Use semantic HTML first: landmarks (`header`, `nav`, `main`, `article`, `section` with heading, `footer`, `figure`), one `h1`, no skipped heading levels, lists for lists, `button`/`a` for interaction. ARIA only when no native element exists.
   - Include ARIA attributes (`aria-label`, `aria-expanded`, `aria-describedby`) for interactive UI controls lacking default native semantics.
   - Enforce keyboard navigation support (`onKeyDown` paired with `onClick`).

5. **Typing**:
   - Follow [lang-typescript](../lang-typescript/SKILL.md): no `any` on props, mocks, store setters, or `nodeTypes`. Type React Flow / wouter test doubles with `ReactNode` and the component's real props.

6. **Data fetching & effects**:
   - Prefer framework data libraries already in the repo (TanStack Query, SWR, router loaders). Do not invent a parallel global fetch cache in Context.
   - Derive values during render; reserve `useEffect` for synchronizing with external systems (DOM, subscriptions, non-React widgets).

## Testing (XFN defaults)

Owned by [agent-xfn](../agent-xfn/SKILL.md); prefer repo tools if present:

- **Unit / component** - Vitest + Testing Library; query by role/label, not CSS class soup
- **Browser E2E** - Playwright against critical flows
- **Accessibility** - `@axe-core/playwright` on touched pages; keep `eslint-plugin-jsx-a11y` in lint
- **Security regression** - Authz/abuse cases when the SPA owns privileged client calls
- **Load** - Lighthouse / k6 only when SLOs exist for the SPA surface

## Anti-patterns

| Refuse | Do instead |
|--------|------------|
| Domain rules and API mapping inside presentational JSX | Presentational UI + `use<Feature>` hooks / adapters |
| Mutating state objects / arrays in place | Immutable updates; functional `setState` |
| Bloated global Context for every feature | Co-locate state; Context only for true app chrome |
| `useEffect` to compute derived values | Compute during render; effects for external sync only |
| `div`/`span` click handlers without keyboard support | Semantic `button`/`a`; pair `onKeyDown` when custom widgets need it |
| Skipping landmarks / heading hierarchy | Semantic HTML landmarks; one `h1`; no skipped levels |
| `any` on props, mocks, or store setters | Real prop types / `Partial<T>` / typed fakes ([lang-typescript](../lang-typescript/SKILL.md)) |
| 200+ line JSX trees in one component | Extract sub-components; keep a single responsibility |
| Fetch-and-cache reinvented in Context | Repo-standard query library or server-driven data |
| Tests that assert CSS class soup or component source | Query by role/label; assert the rendered result a user can observe |

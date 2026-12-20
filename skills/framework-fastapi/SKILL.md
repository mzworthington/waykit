---
name: framework-fastapi
description: >-
  Applies FastAPI patterns with thin route adapters, dependency-injected ports,
  Pydantic request models at the edge, and vertical-slice handlers. Use when
  working in FastAPI apps, APIRouter modules, or Python ASGI APIs.
kind: profile
phase: stack
triggers:
  - fastapi
  - apirouter
  - uvicorn
  - starlette
  - pydantic
depends-on:
  - lang-python
tools:
  - read
  - write
  - shell
disable-model-invocation: false
---
# FastAPI Gold Standards

- **Routes are adapters** - Path operations map DTOs and call use-case handlers; no business rules in router functions.
- **Vertical slices** - One router/handler cluster per capability under `features/<slice>/`.
- **DI** - Inject ports via `Depends`; bind concrete adapters in composition root only.
- **Validation** - Pydantic models at the HTTP edge; domain types inward.
- **Async** - Use async endpoints for I/O-bound adapters; keep domain CPU logic plain functions when possible.
- **Composition root** - Wire `APIRouter` mounts, settings, and adapter bindings in one place (`main` / `create_app`); routers never import concrete DB/client modules.
- **OpenAPI** - Prefer response models and status codes on path operations so the generated schema matches the contract; do not invent parallel undocumented shapes.

## Testing (XFN defaults)

Owned by [agent-xfn](../agent-xfn/SKILL.md); prefer repo tools if present:

- **API / E2E** - `httpx` ASGI `AsyncClient` / `TestClient` against the app factory; Playwright when a UI exists
- **Slice unit** - Call handlers with Protocol fakes; do not stand up the full ASGI stack for pure domain cases
- **Accessibility** - axe on UI surfaces when present
- **Security regression** - Authz/abuse cases around routes and dependencies (`Depends` overrides in tests)
- **Load** - k6 against critical routes when SLOs exist

## Anti-patterns

| Refuse | Do instead |
|--------|------------|
| Business rules inside path operations | Thin router → handler; rules in the use case |
| `Depends` that constructs SQLAlchemy/HTTP clients inline | Bind adapters in the composition root; inject ports |
| One Pydantic model for request, ORM row, and response | Inbound DTO → domain → outbound response model |
| Sync `def` endpoints that block on I/O | `async def` + async adapters, or offload CPU to a worker |
| Global mutable app state / module-level clients | Lifespan / DI-scoped resources |
| Catch-all `except Exception` returning 500 with internals | Domain/HTTP exception handlers; Problem Details or stable error models |
| Fat `main.py` with every route | `APIRouter` per slice under `features/<slice>/` |
| Skipping response_model / status_code | Declare OpenAPI shapes that match the contract |
| `TestClient` for every domain assertion | Protocol fakes for handlers; ASGI client for the HTTP adapter |
| Tests that assert source text, private helpers, or restated constants | Assert the public result a caller can observe |

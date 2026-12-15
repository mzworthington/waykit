# Scripts

Put smoke / driver entrypoints here. Keep them runnable from the app repo root.

## Stub

| File | Purpose |
|------|---------|
| `smoke.sh` | Happy-path proof for the journey (replace body) |

Example shape:

```bash
#!/usr/bin/env bash
set -euo pipefail
# cd to app root if needed
# pnpm exec playwright test tests/e2e/checkout.spec.ts
# or: curl -fsS "$BASE_URL/health"
echo "TODO: replace with the real product proof command"
exit 1
```

Mark the script executable after you replace the stub (`chmod +x`).

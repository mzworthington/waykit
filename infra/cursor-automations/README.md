# Optional Cursor + Pulumi path

This stack is **off by default**. Skip it unless you want Pulumi in the Waykit clone to manage Cursor Automations.

Default quality-loop setup stays on the dashboard:

```bash
wk loops setup --write
```

That writes `.cursor/waykit-loops/` for `/automate`. It does not write Pulumi files into the app repo.

## Opt in

From the Waykit clone:

```bash
WAYKIT_CURSOR_PULUMI=1 pnpm install
cd infra/cursor-automations
pulumi config set --secret cursor:token
pulumi preview
```

`WAYKIT_CURSOR_PULUMI=1` generates the Cursor SDK during `pnpm install`. Leave the variable unset to keep the path off.

The stack declares the eight catalog loops for every workspace repo. Filing loops use Composer 2.5. `vendor-pr` and `work-picker` use Grok 4.7. After `pulumi up`, run `wk loops sync` in each checkout so `wk loops status` can read the live UUIDs.

Connect GitHub, Linear, PostHog, Cloudflare Observability, and SonarQube on [cursor.com/agents](https://cursor.com/agents). The `vendor-pr` Dependabot / CodeQL alert trigger is absent from the provider schema; that loop uses a pull-request opened stand-in.

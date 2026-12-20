# Kit Grok Build quality-loop stack

Desired state lives in each repo's `.waykit/loops.yaml`. Apply from that checkout:

```bash
wk loops setup --write
wk loops apply
```

This directory is the kit-owned Pulumi program. `wk loops apply` selects a stack named from the repo slug (`loops-archlens` and so on). Do not copy this program into the applying repo.

Connect GitHub, Linear, PostHog, Cloudflare Observability, and SonarQube on [cursor.com/agents](https://cursor.com/agents).

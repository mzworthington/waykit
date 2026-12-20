---
status: Accepted
date: 2026-12-20
deciders: [kit maintainers]
---

# 0009. Repo loops DSL with kit-owned Pulumi apply

## Context and Problem Statement

Quality loops need a readable desired state per repo: name, model, provider and the other loop fields. Early designs put either the whole fleet in one Waykit Pulumi stack, or a Pulumi program under `.waykit/pulumi` in every applying repo. The question: where do desired state, apply machinery and stack state live so other operators can reuse Waykit without copying IaC into each checkout?

## Decision Drivers

* Repo checkout stays config: `.waykit/loops.yaml` is the source of truth
* Waykit CLI owns apply across providers, starting with Grok Build
* Prompt bodies change only on a Waykit release
* One Pulumi stack per repo, without a Pulumi tree in that repo
* Fleet loops stay on `mzworthington/mzworthington`

## Considered Options

* **Option A:** Keep one kit fleet stack and a kit catalog as source of truth
* **Option B:** Scaffold a Pulumi program under `.waykit/pulumi/cursor` in every repo
* **Option C:** Repo holds `.waykit/loops.yaml`; `wk loops apply` runs the kit Pulumi program and a per-repo stack

## Decision Outcome

Chosen option: "**Option C**", because the DSL is the portable contract, Pulumi stays an adapter inside Waykit, and operators do not vendor SDK or program files into product repos.

Each loop item names `provider`. The canonical Grok Build slug is `grok-build`. The parser still accepts `cursor` and stores `grok-build`. Prompt ids resolve against kit templates at apply time.

### Consequences

* Good, because a repo can change cadence, model or provider without a Waykit release, and apply stays one CLI path
* Bad, because Pulumi Cloud still holds stack state, and a kit checkout is required to preview or apply
* Follow-up: purge the previous fleet stack and recreate Automations from each repo DSL. Later providers (Claude, Copilot, Antigravity) add adapters behind the same DSL

## Architecture sketch

```mermaid
flowchart LR
  Dsl[".waykit/loops.yaml"] --> Wk["wk loops apply"]
  Prompts["kit prompt templates"] --> Wk
  Program["infra/cursor-automations"] --> Wk
  Wk --> Stack["Pulumi stack loops-repo"]
  Stack --> Automations["Grok Build Automations"]
```

## Links

* Related ADRs: [0008](./0008-no-claude-agent-teams-or-ralph-vs-wk-loops.md)
* SOP: [quality-loops](../../SOPs/quality-loops.md)
* Operator map: [Quality loops](../loops.md)
* Arch norms: hexagonal, DDD, vertical slices ([CODING_PHILOSOPHY](../../CODING_PHILOSOPHY.md) via kit)

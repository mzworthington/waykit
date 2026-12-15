# Agent Bootstrap

This repository **is** Waykit (the `.agents` kit). Consumers symlink `~/.agents` here (`install.sh`). App repos use the thin handshake: [templates/project-AGENTS.md](./templates/project-AGENTS.md).

Do not commit or push unless the user explicitly asks.

**Do not eager-read** philosophy, SOPs, or skills. Use this index, then load only what the task needs (file read or **kit-knowledge** MCP).

**Classify the job first** (`wk job suggest "<symptom>"` or [docs/today-jobs.md](./docs/today-jobs.md)). Default to debug; open the feature lifecycle only for a new capability.

## Invariants (always on)

1. **Hexagonal** - dependencies point inward; domain stays pure.
2. **Mermaid** for architecture diagrams in docs. **ASCII/box-drawing** for TTY CLI chrome ([CODING_PHILOSOPHY.md](./CODING_PHILOSOPHY.md) §8).
3. **Commits / tickets** - conventional subjects ([SOPs/conventional-commits.md](./SOPs/conventional-commits.md)); type follows **behavior**. Linear: [SOPs/linear-ticket-workflow.md](./SOPs/linear-ticket-workflow.md) (main, uncommitted unless asked).
4. **Tests are the behavior catalog** - align functional + XFN impact before non-trivial coding.
5. **One MCP profile per session** - skill `mcp:` ids; `wk mcp restore --project` on COMPLETE ([mcps/README.md](./mcps/README.md)).

## Load on demand

| Need | Load |
|------|------|
| Job vs feature / debug | `wk job suggest` · [docs/today-jobs.md](./docs/today-jobs.md) |
| Architecture / clean-code | [CODING_PHILOSOPHY.md](./CODING_PHILOSOPHY.md) or kit-knowledge `get_philosophy_section` |
| Feature routing / multi-phase | [agent-orchestrator](./skills/agent-orchestrator/SKILL.md) |
| Phase work | Matching `skills/agent-*` only for that phase |
| Stack rules | Matching `lang-*` / `framework-*` / `profile-*` for the repo |
| CI/CD / GitHub Actions | [profile-pipeline](./skills/profile-pipeline/SKILL.md) |
| Catalog / XFN matrix | [SOPs/behavior-catalog-and-xfn.md](./SOPs/behavior-catalog-and-xfn.md) during Design |
| Opt-in host hooks (format / Stop verify / skill telemetry) | [SOPs/host-hooks.md](./SOPs/host-hooks.md) (`wk hooks`; compose with [tdd-guard](./SOPs/tdd-guard.md)) |
| Debug / RCA | [agent-debug](./skills/agent-debug/SKILL.md) + [SOPs/hypothesis-driven-debug.md](./SOPs/hypothesis-driven-debug.md) |
| Product bet / PRD / flags | [agent-prd](./skills/agent-prd/SKILL.md) + [SOPs/hypothesis-driven-development.md](./SOPs/hypothesis-driven-development.md) |
| EDD (prompts, tools, routing; **alpha**) | [docs/edd.md](./docs/edd.md) + [SOPs/eval-driven-development.md](./SOPs/eval-driven-development.md) |
| Model / host slug | [SOPs/model-routing.md](./SOPs/model-routing.md) (`wk model resolve`) |
| Subagent vs skill | `get_sop` `subagent-launch` (`wk agents status`) |
| Parallel write specialists | [SOPs/git-worktrees.md](./SOPs/git-worktrees.md) (`wk agents launch-prompt --worktree`) |
| SOP / handover | **kit-knowledge** (`search_kit`, `get_sop`, `get_handover`) |
| Ontology | `ontology/schema.yaml` (index derived; [ontology/README.md](./ontology/README.md)) |
| Cross-session facts | **memory** MCP (glossary/SLO/prefs; never secrets) |
| Vendor API docs | **context7** MCP |
| Linear | **linear** MCP on `default` |
| CI status | **build-monitor** on `default` |
| Warp / PostHog / tokens | `wk mcp warp`; [agent-posthog](./skills/agent-posthog/SKILL.md); [coding-agent-observability](./SOPs/coding-agent-observability.md) |
| Signals → Linear | [quality-loops](./SOPs/quality-loops.md) (`wk loops`); PostHog / Sonar intake SOPs |
| Crime-scene report | [complexity-hotspots](./SOPs/complexity-hotspots.md) §8 |
| Session hygiene (rewind / compact / new task) | [SOPs/session-hygiene.md](./SOPs/session-hygiene.md) |
| Challenge before ship (feature COMPLETE) | [challenge-before-ship](./SOPs/challenge-before-ship.md) · reuse [agent-grill-me](./skills/agent-grill-me/SKILL.md); debug stays light |

## Phase → skill

| Phase | Skill |
|-------|-------|
| Idea stress-test | [agent-grilling](./skills/agent-grilling/SKILL.md) / [agent-grill-me](./skills/agent-grill-me/SKILL.md) |
| PRD / product bet | [agent-prd](./skills/agent-prd/SKILL.md) |
| Spec | [agent-spec](./skills/agent-spec/SKILL.md) |
| Linear backlog / stories | [agent-user-stories](./skills/agent-user-stories/SKILL.md) |
| TDD short loop | [agent-tdd](./skills/agent-tdd/SKILL.md) ([SOPs/tdd-guard.md](./SOPs/tdd-guard.md)) |
| XFN | [agent-xfn](./skills/agent-xfn/SKILL.md) |
| Adapter deep-dive | [agent-adapter](./skills/agent-adapter/SKILL.md) (if gear 2 is too large) |
| UI / copy | [agent-ui](./skills/agent-ui/SKILL.md), [agent-copy](./skills/agent-copy/SKILL.md) |
| Migration / API | [agent-migration](./skills/agent-migration/SKILL.md), [agent-api-contract](./skills/agent-api-contract/SKILL.md) |
| Review / docs / release | [agent-review](./skills/agent-review/SKILL.md), [agent-docs](./skills/agent-docs/SKILL.md), [agent-release](./skills/agent-release/SKILL.md) |
| Incident / security / arch | [agent-incident](./skills/agent-incident/SKILL.md), [agent-security](./skills/agent-security/SKILL.md), [agent-arch-drift](./skills/agent-arch-drift/SKILL.md), [agent-adr](./skills/agent-adr/SKILL.md) |
| Prune / perf / debug / telemetry | [agent-prune](./skills/agent-prune/SKILL.md), [agent-perf-opt](./skills/agent-perf-opt/SKILL.md), [agent-debug](./skills/agent-debug/SKILL.md), [agent-telemetry](./skills/agent-telemetry/SKILL.md), [agent-cloudflare-ops](./skills/agent-cloudflare-ops/SKILL.md), [agent-posthog](./skills/agent-posthog/SKILL.md) |
| Pre-commit | [agent-pre-commit](./skills/agent-pre-commit/SKILL.md) |
| Ship / verify (COMPLETE gate) | [agent-ship](./skills/agent-ship/SKILL.md) ([SOPs/ship-verify.md](./SOPs/ship-verify.md); product verifier template: [templates/product-verification-skill/](./templates/product-verification-skill/)) |

Handovers: `<repo>/.waykit/handover/` ([templates/handover.md](./templates/handover.md)). Specs: `docs/spec/`. Pre-commit + [challenge-before-ship](./SOPs/challenge-before-ship.md) before feature **COMPLETE** (debug path stays light). Port-crossing changes also need [agent-ship](./skills/agent-ship/SKILL.md) product verify.

Public site: [waykit.dev](https://waykit.dev). Taxonomy: [skills/README.md](./skills/README.md). MCP: [mcps/README.md](./mcps/README.md). Budget: [SOPs/context-budget.md](./SOPs/context-budget.md).

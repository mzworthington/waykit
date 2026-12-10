# Waykit

[![CI](https://img.shields.io/badge/CI-Passing-brightgreen?style=for-the-badge&logo=github-actions)](./.github/workflows/ci.yml)
[![Quality gate](https://img.shields.io/sonar/alert_status/mzworthington_waykit?server=https%3A%2F%2Fsonarcloud.io&style=for-the-badge&logo=sonarqube)](https://sonarcloud.io/summary/new_code?id=mzworthington_waykit)
[![Lifecycle](https://img.shields.io/badge/Lifecycle-SDLC-blueviolet?style=for-the-badge&logo=git)](./docs/lifecycle.md)
[![Pages](https://img.shields.io/badge/Docs-waykit.dev-blue?style=for-the-badge&logo=github)](https://waykit.dev/)
[![License](https://img.shields.io/badge/License-Unlicense-success?style=for-the-badge)](./LICENSE)
[![Version](https://img.shields.io/github/v/release/mzworthington/waykit?style=for-the-badge&logo=github&label=Version)](https://github.com/mzworthington/waykit/releases)
[![Waykit on StartupScores](https://startupscores.com/badge/waykit.svg?style=shield&v=combo&theme=dark)](https://startupscores.com/open-source/waykit)


Product lifecycle for coding agents: **Grill, spec, TDD, ship, learn**

Give your coding agents a release bar. Waykit provides the full product and software delivery lifecycle, from Spec to Test to Release, plus the feedback loops that make every session better than the last.

![Four concentric rings: Waykit, Signals, Plan, and Build](./web/public/assets/waykit-loops.svg)

Site: [waykit.dev](https://waykit.dev/). Start in the docs:

- [Feature lifecycle](https://waykit.dev/docs/lifecycle). Grill, spec, TDD, XFN, audit, release. EDD (alpha) sits here when tools are the change.
- [Quality loops](https://waykit.dev/docs/loops). CI, RUM, Lighthouse and Sonar file Linear tickets. Hygiene then the work picker turns them into draft PRs.
- [Jobs for today](https://waykit.dev/docs/jobs). Debug vs feature, a fat context, a tool call. Pick one and run it.

The CLI is `wk`. Same `AGENTS.md`, same skills, MCP composed into Cursor, Claude Code, GitHub Copilot and Antigravity. [Hosts](./docs/hosts.md).

## Install

```bash
curl -fsSL https://raw.githubusercontent.com/mzworthington/waykit/main/install.sh | sh
wk init . --mcp default --hook
```

macOS / Linux; needs git, Node 22+, and the pnpm version in `package.json` `packageManager`. A different pnpm stops `./install.sh`. Already cloned this repo? Run `./install.sh` from the checkout. If `wk` is not found, add `~/.local/bin` to `PATH`.

Then [start here in 10 minutes](https://waykit.dev/docs/start).

## Used on our own product repos

Waykit is not only this kit. First-party checkouts run the thin handshake, kit MCP and `wk align`. Open `AGENTS.md` if you want to see a consumer in the wild.

| Product | What it is | What to look at |
| :--- | :--- | :--- |
| [ArchLens](https://github.com/mzworthington/archlens) | Architecture canvas and CLI | Hexagonal `@archlens/core`, TDD for parsers, sparse ADRs |
| [RoMini](https://github.com/mzworthington/RoMini) | Screen-free NFC audio player on a Pi | Parent dashboard maps tags. Hexagon, TDD, bedtime-script skill |
| [steerco](https://github.com/mzworthington/steerco) | Executive steering workspace | In-app docs, Cloudflare Pages, handover under `steerco/` |
| [React Cloudflare template](https://github.com/mzworthington/react-cloudflare-template) | Greenfield product starter | The handshake `wk init` writes, already aligned so clones inherit it |
| [GPIO build monitor](https://github.com/mzworthington/gpio-build-monitor) | Pi LEDs and a Cloudflare Worker status UI | Python plus Pulumi. Default MCP for agents; cloudflare-ops only when the Worker is the job |

More on the site: [used in](https://waykit.dev/docs/used-in).

---

## What do I use this for today?

| Job in front of you | Do this |
| :--- | :--- |
| Never installed Waykit | [Install](#install), then [start here in 10 minutes](https://waykit.dev/docs/start) |
| Typo, bug, or failed job | `agent-debug` + light XFN if UI/auth/SLO. `wk debug-board <project> "<symptom>"`. Not grill → spec. |
| Starting a product feature | Orchestrator lifecycle (grill → PRD if bet → stories → spec → TDD + XFN → audit → release → confirm/kill) |
| Always-on rules are too fat | `wk measure-context` then `wk check` |
| Owned repos missing README / license / templates | `wk doctor --owned --scan <dev-dir>` |
| App repo drifted from the Waykit handshake | `wk align .` (`--write` fills host pointers; `wk mcp default --project` for kit MCP). Fleet: `wk align --owned --scan <dev-dir>`. Product PRs can call the reusable [align-consumer](./docs/align.md#consumer-ci) workflow. |
| Quality-loop Cursor Automations | `wk loops status` / `wk loops setup --write` |
| Which kit am I running? | `wk version` (`--check` warns if origin is weeks ahead; does not pull) |
| Agent picked the wrong tool / made-up args | Write a JSONL case → `wk eval run --suite evals/edd/demo.yaml --model scripted` |
| Gate a prompt or schema change | `wk eval ci --suite evals/edd/demo.yaml --threshold-routing 95 --out out/reports` |
| Promote a prod miss into the suite | `wk eval shadow --infile evals/edd/examples/prod-turns.jsonl --sample 1 --seed 1 --out out/shadow-fails.jsonl` |

Tangible proof on the site: [before / after](https://waykit.dev/evals/edd/examples/before-after) · [interactive demo](https://waykit.dev/docs/edd) · [jobs for today](https://waykit.dev/docs/jobs).

Teaching suite: [evals/edd/demo.yaml](./evals/edd/demo.yaml) ([before-after write-up](./evals/edd/examples/before-after.md)). CI seed: [architecture_routing](./evals/edd/architecture_routing.yaml). Live golden: [evals/edd/goldens](./evals/edd/goldens/README.md).

---

## Lifecycle plus learning loops

| Pillar | Outcome |
| :--- | :--- |
| **Lifecycle skills** | Grill → spec → TDD short loop → XFN → security → release via `agent-*` roles |
| **Architecture** | Hexagonal + DDD + vertical slices + clean code ([CODING_PHILOSOPHY.md](./CODING_PHILOSOPHY.md); applicability/opt-out included) |
| **Learning loops** | Behavior catalog, XFN gates, evals for tool calls, prod misses back into the suite |
| **One rules file** | `AGENTS.md` is the handshake; `wk export-rules` copies one host-pointer stub to each IDE entry point |
| **MCP catalog** | One profile composed into Cursor, Claude, Copilot and Antigravity config files ([mcps/](./mcps/), [docs/hosts.md](./docs/hosts.md)) |
| **Context budget** | Always-on bootstrap under ~8KB; `wk measure-context` / `wk check` ([docs/kit.md](./docs/kit.md)) |
| **Security audit** | Prompt injection, secrets, entropy, unpinned skills (`wk audit`) |

```mermaid
sequenceDiagram
  autonumber
  participant O as agent-orchestrator
  participant G as agent-grilling
  participant P as agent-prd
  participant S as agent-spec
  participant T as agent-tdd
  participant X as agent-xfn
  participant Sec as agent-security
  participant Arch as agent-arch-drift
  participant Tel as agent-telemetry
  participant R as agent-release

  O->>G: Stress-test idea, contract vs bet
  O->>P: PRD / bet card when value is unproven
  O->>S: BDD spec (flag off / on / kill when flagged)
  O->>T: Inventory catalog and plan test impact
  O->>X: Cross-functional quality matrix
  O->>T: TDD short loop (gear 1 + gear 2)
  O->>X: Green apply-row XFN suites
  O->>Sec: Security and OWASP audit
  O->>Arch: Hexagonal boundaries, no drift
  O->>Tel: SLOs plus leading indicator
  O->>R: Conventional PR title, flag expiry
```

When the change is a prompt or tool schema, TDD includes **Eval-Driven Development (alpha)**: write a failing eval, green the contract, gate merges with `wk eval ci --threshold-routing 95`. This is a routing/schema harness with a scripted merge gate, not a full EDD product. Details: [docs/edd.md](./docs/edd.md).

```mermaid
flowchart LR
  intent[Agent intent] --> edd[EDD red / green / refactor]
  edd --> ci[CI threshold gate]
  ci --> ship[Ship]
  ship --> prod[Prod OTel + shadow judge]
  prod -->|miss| edd
```

```bash
wk eval run --suite evals/edd/demo.yaml --model scripted
wk eval ci --suite evals/edd/demo.yaml --threshold-routing 95 --out out/reports
wk eval report --format md --out out/reports
```

---

## After install

Optional: prove routing on the teaching suite (offline scripted driver):

```bash
wk eval run --suite evals/edd/demo.yaml --model scripted
wk eval ci --suite evals/edd/demo.yaml --threshold-routing 95 --out out/reports
```

| Command | Purpose |
| :--- | :--- |
| `wk init [dir]` | Bootstrap `AGENTS.md`, IDE rules, MCP, pre-commit |
| `wk doctor [dir]` | Community-file check on repos you admin (`--owned`, `--write` fills gaps; `--json` for findings) |
| `wk align [dir]` | Consumer handshake, host pointers, kit MCP, commit-msg (`--write` seeds; `--owned --scan` for a worktree farm; `--json` for findings) |
| `wk loops [status\|setup]` | Quality-loop Cursor Automations catalog, dashboard MCP checklist, project pack (`--write` fills `.cursor/waykit-loops`; alias `automations`) |
| `wk version` | Package/git describe and whether `~/.agents` is this clone (`--check` warns if stale) |
| `wk completion install` | Write a live tab-completion stub (zsh + bash); verbs follow the current `wk` |
| `wk mcp <profile>` | Compose a named profile into Cursor, Claude, Copilot, and Antigravity (`--install` / `--project`) |
| `wk check` | Local quality gate (boundaries, audit, evals, EDD CI, context budget; `--json` for findings) |
| `wk boundaries check` | Fail when a TypeScript import crosses a forbidden layer in `boundaries.yaml` |
| `wk eval run\|watch\|report\|ci` | Eval harness for agent tool routing and schemas |
| `wk eval` | Skill-trigger harness (which specialist activates) |
| `wk audit` | Security and supply-chain audit |
| `wk validate` / `wk verify` | Eval schema + skills layout and role line budget |
| `wk export-rules` | Copy `templates/host-pointer.md` → Cursor, Claude, Copilot, Gemini/Antigravity, and Windsurf filenames |
| `wk sync` | Install upstream skills from the lockfile, then refresh user kit subagent stubs |
| `wk measure-context` | Always-on context budget |
| `wk model resolve` | Capability class + host slug (`models/catalog.yaml`) |
| `wk site assemble` | Copy `web/dist` plus public Markdown into `site/` (after `pnpm --dir web build`) |
| `pnpm site:dev` | Astro docs app (Markdown in `docs/`) |

`pnpm wk` runs the CLI in this repo.

---

## Docs map

Start with the path that matches what you’re trying to do:

1. **Feature work:** [Feature lifecycle](./docs/lifecycle.md) → [orchestrator](./skills/agent-orchestrator/SKILL.md) → [behavior catalog and XFN](./SOPs/behavior-catalog-and-xfn.md)
2. **Architecture and bootstrap:** [Coding philosophy](./CODING_PHILOSOPHY.md) (incl. applicability) → [ADRs](./docs/ADRs/README.md) → [AGENTS.md](./AGENTS.md)
3. **Skills and MCP:** [skills/README.md](./skills/README.md) → [mcps/README.md](./mcps/README.md) → [hosts](./docs/hosts.md)
4. **Prove tool calls (EDD, alpha):** [demo suite](./evals/edd/demo.yaml) → [before/after](./evals/edd/examples/before-after.md) → [EDD guide](./docs/edd.md)
5. **Prod feedback:** [EDD production telemetry](./SOPs/edd-production-telemetry.md) (`wk eval shadow` + `from-trace`)
6. **Operators:** [What Waykit gives you](./docs/kit.md) → [Repo doctor](./docs/doctor.md) → [Consumer align](./docs/align.md) → [Used on our own product repos](./docs/used-in.md) → [Context budget](./SOPs/context-budget.md)
7. **Live kit graph:** [Waykit map](./docs/map.md) → [author the map](./ontology/README.md) (`wk ontology check`)

Site: [waykit.dev](https://waykit.dev/). Markdown in `docs/`, Astro app in `web/` (`pnpm site:dev`). HTML routes like [/docs/kit](https://waykit.dev/docs/kit) sit next to the raw [`.md` URLs](https://waykit.dev/docs/kit.md).

---

## This checkout

App repos only need `wk` on PATH. This table is for people changing Waykit itself:

| Path | Role |
|------|------|
| `bin/kit`, `bin/kit.ts` | CLI on PATH (parse → run); public name is `wk` |
| `wk /src/cli/` | Argv parser, help, and command dispatch |
| `wk /src/` | Implementation and unit tests, grouped by area (`bootstrap/`, `edd/`, `ontology/`, …) |
| `evals/` | Skill-trigger JSON suites and EDD YAML/JSONL |
| `skills/`, `mcps/` | Lifecycle skills and MCP catalog |

```bash
pnpm install
pnpm typecheck && pnpm test && pnpm wk check
pnpm test:ci       # same + Markdown report at out/reports/unit-test-report.md (CI Summary)
pnpm check         # tests, then wk check (boundaries, audit, evals, EDD CI, context budget)
```

Contributing: [CONTRIBUTING.md](./CONTRIBUTING.md). Security: [SECURITY.md](./SECURITY.md).

---

## License

[Unlicense](./LICENSE) (Public Domain).

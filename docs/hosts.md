# Hosts: Cursor, Claude Code, Copilot, Antigravity

Lifecycle rules live in `AGENTS.md`. `wk init` and `wk export-rules` copy one thin stub (`templates/host-pointer.md`) to each host filename. `wk mcp` writes MCP config in the file that host actually reads. `wk model resolve --host …` maps the same capability class to that host’s model slug.

Windsurf is **rules-only forever**. `wk export-rules` / `wk align` keep `.windsurfrules`. `wk mcp` does not accept `--host windsurf` and does not write a Windsurf MCP file. Cascade’s own MCP UI is outside this kit.

## What each host gets

| Surface | Cursor | Claude Code | GitHub Copilot / VS Code | Antigravity / Gemini CLI |
|---------|--------|-------------|--------------------------|---------------------------|
| Rules | `CLAUDE.md` (no `.cursorrules`; Cursor injects both) | `CLAUDE.md` | `.github/copilot-instructions.md` | `GEMINI.md` |
| TDD hooks | `.cursor/hooks.json` and `.cursor/hooks/waykit-tdd-guard.sh` (`wk tdd-guard install`) | `.claude/settings.json` hooks | not installed | not installed |
| Opt-in hooks | `wk hooks install` (format + Stop verify; optional `--with-telemetry`) | same writers into `.claude/settings.json` | not installed | not installed |
| Inner-loop commands | `~/.cursor/commands` (`wk commands install`) | `~/.claude/commands` (`wk commands install`) | not installed | not installed |
| Project MCP | `.cursor/mcp.json` | `.mcp.json` | `.vscode/mcp.json` (`servers`) and shared `.mcp.json` | `.agents/mcp_config.json` |
| User MCP | `~/.cursor/mcp.json` | `~/.claude.json` (`mcpServers`) | `~/.copilot/mcp-config.json` | `~/.gemini/config/mcp_config.json` |
| Model overlay | `models/hosts/cursor.yaml` | `models/hosts/claude.yaml` | `models/hosts/copilot.yaml` | `models/hosts/antigravity.yaml` |
| External skills (`wk sync`) | `~/.cursor/skills` | symlink `~/.claude/skills` | not mirrored (use repo `.mcp.json`) | symlink `~/.gemini/skills` |

Canonical content is still `AGENTS.md`, `skills/`, and `mcps/`. Host files are adapters: the same pointer, not a symlink to `AGENTS.md` (Cursor loads `AGENTS.md` plus host files in one session).

A fresh `./install.sh` installs the **core profile** (debug, spec, TDD, cross-functional quality, review, pre-commit, and ship/verify) into `~/.cursor/skills`, `~/.claude/skills`, `~/.gemini/skills`, and `~/.agents/skills`. Both Cursor and Claude invoke those skills from the profile paths—no Claude-only always-on rules. Packs add the same way as an MCP profile: `wk skills cloudflare --install`. The full set is `wk skills full --install`. List what is installed with `wk skills`. Product-journey verifiers for consumer apps stay skills-local via [templates/product-verification-skill/](../templates/product-verification-skill/).

```bash
wk init . --mcp default --hook
wk align .
wk mcp default --install
wk mcp default --install --host claude
wk mcp default --project
wk mcp restore --project
wk model resolve --skill agent-tdd --spec-complete --host claude
wk model resolve --skill agent-tdd --spec-complete --host copilot
wk model resolve --skill agent-tdd --spec-complete --host antigravity
```

`--host` accepts `cursor`, `claude`, `copilot`, `antigravity` (aliases: `gemini`, `agy`), a comma list, or `all` (default).

## What is still host-shaped

Cursor’s in-product skill picker and Task `model` slugs are the deepest. Claude Code and Antigravity pick up Agent Skills from their user skill dirs after `wk sync`. Copilot Chat reads `.vscode/mcp.json`; Copilot’s Agent Host also reads workspace `.mcp.json`.

Waykit-authored `skills/agent-*` stay in the Waykit clone (`~/.agents/skills`). Hosts that do not walk that tree still need the handshake: read `~/.agents/AGENTS.md`, then load the skill file.

Which roles may become Cursor/Claude **subagents** (fresh window) vs stay skills: [subagent allowlist](./subagents.md). Profiles never become agents.

```bash
wk agents generate
wk agents install
wk commands generate
wk commands install
```

`wk agents install` (also `wk align . --write` and `wk sync --install`) copies kit stubs into **user** `~/.cursor/agents` and `~/.claude/agents`. It does not write the product repo’s `.cursor/agents`, and it does not invent Copilot or Antigravity agent dirs. Launch contract: [subagent launch](/SOPs/subagent-launch). Run `wk agents status` for launch vs skills-only. `WK_SUBAGENTS=0` in the host’s start shell keeps specialists as skills in the parent without uninstalling stubs. Print the Task body with `wk agents launch-prompt --skill <id>`. Parallel writers: [git worktrees](/SOPs/git-worktrees) — create from primary `HEAD`, pass the **same** directory to `--worktree` (Claude’s `.claude/worktrees/<name>` or a sibling path, not both).

`wk commands generate` writes thin slash-command prompts under kit `commands/` from [Jobs for today](./today-jobs.md) (debug, measure-context) plus `job suggest` and `agents launch-prompt` recipes. `wk commands install` copies them into **user** `~/.claude/commands` and `~/.cursor/commands` (Cursor bodies drop YAML frontmatter). These are on-demand host commands — they do **not** grow `AGENTS.md` or change `wk measure-context`. Metaphor map: [subagents](./subagents.md#command--agent--skill).

OAuth popups differ (Cursor vs Claude vs VS Code). Stdio servers that need env vars still need those vars in the process that launches the host.

Coding-agent **token / cost / trace** export is host OTLP into Grafana Cloud, not an extra MCP on `default`. Desktop hosts use the laptop collector on `:4318`. Cloud Agents use the public Grafana OTLP endpoint. Claude Code and Copilot have native exporters; Cursor Enterprise is metrics/logs only (hooks for traces). Procedure: [coding-agent-observability](/SOPs/coding-agent-observability). Probe: `wk otel probe`. SigNoz remains the previous store (`wk mcp signoz --install`).

Opt-in format / Stop verify / skill telemetry: [host-hooks](/SOPs/host-hooks) (`wk hooks install`). Composes with TDD Guard; disable with `wk hooks disable`, `WAYKIT_HOST_HOOKS=0`, or Claude `settings.local.json`.

## Claude permissions (allowlist helper)

Claude Code only — not always-on in `AGENTS.md`. Prefer `/permissions` wildcards, sandbox, and **auto mode** over `--dangerously-skip-permissions`.

```bash
wk hooks allowlist suggest
wk hooks allowlist apply           # .claude/settings.local.json (gitignored)
wk hooks allowlist apply --project # merge into .claude/settings.json
```

Procedure: [host-hooks](/SOPs/host-hooks) § Claude permission allowlist helper.

## Cloud Agent and Automations

A Cloud Agent or Cursor Automation does **not** read the local `~/.cursor/mcp.json` that `wk mcp --install` writes. Connect GitHub, Linear, PostHog, Cloudflare Observability, and SonarQube on the Cursor dashboard if unattended loops need them. The public build monitor (`https://monitor.mzworthington.co.uk/mcp`) is on kit `default`; connect that URL on the dashboard when a Cloud Agent should read aggregated CI status. For Cloud Agent traces, point OTLP at the public Grafana Cloud endpoint. Localhost collectors are unreachable from the VM. Missing tools → stop **BLOCKED**; do not invent counts. Operator CLI: `wk loops status` / `wk loops setup --write`. [quality-loops](/SOPs/quality-loops). [MCP library](/SOPs/mcp-library). [coding-agent observability](/SOPs/coding-agent-observability).

## EDD vs hosts

The eval runner is `wk`, not the IDE chat. `--style cli --cli cursor-agent|claude|agy` can drive a live host binary. That path is part of [EDD (alpha)](./edd.md), not a complete eval platform.

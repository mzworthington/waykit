import pc from 'picocolors';
import { formatCliBanner } from './cliBanner.js';
import { CLI_BIN } from './name.js';
import { formatUnknownCommand } from './suggest.js';

export const KIT_HELP_TOPICS = [
  'overview',
  'init',
  'bootstrap',
  'job',
  'status',
  'align',
  'doctor',
  'mcp',
  'skills',
  'check',
  'eval',
  'agents',
  'commands',
  'tdd-guard',
  'hooks',
  'otel',
  'loops'
] as const;

export type KitHelpTopic = (typeof KIT_HELP_TOPICS)[number];

export function isKitHelpTopic(value: string | undefined): value is KitHelpTopic {
  return value !== undefined && (KIT_HELP_TOPICS as readonly string[]).includes(value);
}

/** Catalog body used by overview help and completion coverage tests. */
export const KIT_HELP = `
Waykit CLI (${CLI_BIN})

Usage: ${CLI_BIN} <command> [options]

  Run with no arguments in a terminal for the guided menu.
  Use ${CLI_BIN} help <command> for one topic (init, mcp, eval, agents, …).

Day-to-day:
  Classify the job first    ${CLI_BIN} job suggest "<symptom>"  (debug vs feature)
  Typo, bug, or failed CI   agent-debug (light XFN if UI/auth/SLO). Not grill → spec.
  Product feature           Full lifecycle in AGENTS.md
  Fresh repo setup          ${CLI_BIN} bootstrap .
  Handshake / hygiene       ${CLI_BIN} align .    /  ${CLI_BIN} doctor  /  ${CLI_BIN} status
  Quality-loop Automations   ${CLI_BIN} loops status  /  ${CLI_BIN} loops setup --write
                             DSL lives in .waykit/loops.yaml. Apply with ${CLI_BIN} loops apply.
  Merge bar                 ${CLI_BIN} check

Commands:
  init [dir]           Bootstrap AGENTS.md, host rules, MCP configs, and git hooks
  bootstrap [dir]      init + core skills + TDD Guard + agent stubs (day-1 one-shot)
  job suggest "<text>" Route a symptom to a Jobs-for-today id + skill (agent discoverable)
  jobs list            List Jobs for today from docs/today-jobs.md
  status [dir]         Align + agents mode + context budget in one report
  doctor [dir]         Check community files on repos you admin (report only; --write fills gaps; --json)
  align [dir]          Check consumer handshake, host pointers, kit MCP, and commit-msg (report; --write seeds; --mcp composes kit default; --owned --scan fleet; --json)
  version              Print kit version, git describe, and whether ~/.agents is this clone (--check warns if origin is weeks ahead)
  mcp <profile>        Compose a named MCP profile from mcps/profiles/ for Cursor, Claude, Copilot, and Antigravity
  mcp restore          Recompose the previous project profile (or kit default if none)
  skills [profile]     List the installed skill profile, or install one from skill-profiles/ (--install)
  audit                Run security & supply chain audit across skills and scripts
  scan                 Alias of audit
  validate             Validate evals structure against JSON schemas
  eval                 Run skill-trigger evals, or EDD subcommands (run|watch|report|ci|shadow|dataset|miss-rate)
  export-rules [dir]   Copy the host-pointer stub into Cursor, Claude, Copilot, Gemini/Antigravity, and Windsurf filenames
  metrics              Display telemetry analytics summary for subagent phase handovers
  verify               Verify skills layout, role SKILL.md line budget, subagent allowlist, thin agent stubs, and job commands
  agents generate      Write thin Cursor/Claude agent stubs under agents/ from skills/subagents.yaml
  agents install       Copy those stubs into ~/.cursor/agents and ~/.claude/agents (user scope; not the app repo)
  agents status        Print launch vs skills-only, miss-rate freeze, and expand-kill
  agents launch-prompt Print the parent Task prompt for an allowlisted specialist
  commands generate    Write inner-loop slash commands under commands/ from docs/today-jobs.md
  commands install     Copy those commands into ~/.claude/commands and ~/.cursor/commands (user scope)
  subagents status     Alias of agents status
  sync                 Sync official external skills (Cloudflare, Vercel); also refreshes user kit subagent stubs
  measure-context      Report always-on context budget; pass roots to sum a workspace
  debug-board <proj>   Scaffold a hypothesis-driven debug board
  debug-ci             Fetch failed GitHub Actions logs
  check                Run the local quality gate (audit, ontology, evals, EDD CI, context budget; --json)
  boundaries check     Fail when a TypeScript import crosses a forbidden layer edge
  spec archive         Move a completed spec into docs/spec/archive and update the living spec
  plugin cursor        Generate a Cursor plugin that calls wk
  ontology generate    Dump derived ontology index to gitignored sync/ and web/public/assets/
  ontology check       Validate live-derived index (skill mcp/depends-on/subagent refs)
  memory lint          List legacy memory entities outside the ontology allowlist
  model resolve        Resolve capability class + host slug (models/catalog.yaml)
  site assemble        Copy web/dist plus public Markdown into site/ (needs web build first; optional --out)
  commit-msg           Check a commit subject or PR title (conventional commits)
  tdd-guard            Host TDD hooks (stdin JSON); install|enable|disable
  hooks                Opt-in format/stop/telemetry hooks; Claude allowlist helper
  otel probe|apply|collect|sync  Probe Grafana Cloud OTLP, apply ingest files, start the laptop collector, or sync Cloud Agent runs
  loops [status|setup|sync|apply|preview] Quality-loop DSL, Pulumi apply, recorded IDs (alias: automations)
  completion <shell>   Print a live tab-completion stub (zsh or bash)
  completion install   Write the stub once; verbs stay in sync with this wk
  help                 Display this help menu

Outcomes:
  Report commands print a first line of ok / warn / fail (aligned columns).
  On a TTY, ok is green, warn is orange, fail is red. NO_COLOR (or a pipe) stays plain.
  Exit 1 only on fail. warn is visible and still exit 0 (e.g. miss-rate not-enough).

Examples:
  ${CLI_BIN} init ./my-app --mcp collab --hook
  ${CLI_BIN} doctor --owned --scan ~/Documents/dev
  ${CLI_BIN} doctor . --write --hook
  ${CLI_BIN} align .
  ${CLI_BIN} align . --write
  ${CLI_BIN} align . --write --mcp
  ${CLI_BIN} align . --json
  ${CLI_BIN} align --owned --scan ~/Documents/dev
  ${CLI_BIN} version
  ${CLI_BIN} version --check
  ${CLI_BIN} mcp ops --install
  ${CLI_BIN} mcp default --install --host claude
  ${CLI_BIN} mcp default --project
  ${CLI_BIN} mcp restore --project
  ${CLI_BIN} mcp astro --install
  ${CLI_BIN} mcp cloudflare-ops --install
  ${CLI_BIN} mcp warp --install
  ${CLI_BIN} mcp posthog --install
  ${CLI_BIN} skills
  ${CLI_BIN} skills cloudflare --install
  ${CLI_BIN} skills full --install
  ${CLI_BIN} audit
  ${CLI_BIN} eval
  ${CLI_BIN} eval run --suite evals/edd/architecture_routing.yaml --model scripted
  ${CLI_BIN} eval ci --threshold-routing 95 --out out/reports
  ${CLI_BIN} eval miss-rate
  ${CLI_BIN} ontology generate
  ${CLI_BIN} agents generate
  ${CLI_BIN} agents install
  ${CLI_BIN} agents status
  ${CLI_BIN} agents launch-prompt --skill agent-tdd --project demo
  ${CLI_BIN} commands generate
  ${CLI_BIN} commands install
  ${CLI_BIN} ontology check
  ${CLI_BIN} memory lint
  ${CLI_BIN} model resolve --skill agent-tdd --spec-complete --host cursor
  ${CLI_BIN} model resolve --skill agent-tdd --spec-complete --host claude
  ${CLI_BIN} site assemble
  ${CLI_BIN} export-rules
  ${CLI_BIN} metrics
  ${CLI_BIN} sync --install
  ${CLI_BIN} debug-board archlens "initial load overlap"
  ${CLI_BIN} loops status
  ${CLI_BIN} loops setup --write
  ${CLI_BIN} completion install
  ${CLI_BIN} check
  ${CLI_BIN} check --json
`;

function topicHelp(topic: KitHelpTopic): string {
  switch (topic) {
    case 'overview':
      return KIT_HELP;
    case 'init':
      return `
${CLI_BIN} init [dir]

  Write the thin handshake, host pointers, MCP profile, and optional git hooks.

  --mcp <profile>   Profile from mcps/profiles/ (default: default)
  --host <ids>      cursor, claude, copilot, antigravity, or all
  --hook            Install pre-commit and commit-msg on repos you admin
  --skip-mcp        Skip MCP compose
  --skip-ide        Skip host pointer files

  TTY with no args: ${CLI_BIN} opens a menu. This command stays scriptable.
`;
    case 'align':
      return `
${CLI_BIN} align [dir]

  Report consumer handshake, host pointers, kit MCP, and commit-msg.

  --write           Seed missing files (never overwrite)
  --mcp             Compose kit default into project MCP files
  --owned --scan    Fleet mode over worktrees you admin
  --json            Machine-readable findings
`;
    case 'doctor':
      return `
${CLI_BIN} doctor [dir]

  Community files on GitHub sources you admin. Report only unless --write.

  --write --hook    Fill gaps; install hooks on owned repos only
  --owned --scan    Match local worktrees to gh repo list --source
  --class           kit | product | dns | site | template
  --json            Machine-readable findings
`;
    case 'mcp':
      return `
${CLI_BIN} mcp [profile|restore]

  One MCP profile per session. Do not stack collab + ops globally.

  --install         Write user-scope host files
  --project         Write this checkout's host files
  --reset           Replace the whole server list after the backup
  --host            cursor, claude, copilot, antigravity, or all
  -o <file>         Print composed JSON to a file

  ${CLI_BIN} mcp restore --project
`;
    case 'skills':
      return `
${CLI_BIN} skills [profile] [--install]

  The default install is the core profile: debug, spec, TDD, cross-functional
  quality, review, pre-commit, and ship/verify.

  Packs add onto that profile (Cloudflare, PostHog, infrastructure-as-code, evals).
  The full set is explicit.

  ${CLI_BIN} skills
  ${CLI_BIN} skills core --install
  ${CLI_BIN} skills cloudflare --install
  ${CLI_BIN} skills full --install
`;
    case 'check':
      return `
${CLI_BIN} check

  Local merge bar: audit, ontology, evals, EDD CI, context budget.

  --json            Findings on stdout
`;
    case 'eval':
      return `
${CLI_BIN} eval [run|watch|report|ci|shadow|dataset|miss-rate]

  Skill-trigger evals, or EDD subcommands (alpha).

  ${CLI_BIN} eval
  ${CLI_BIN} eval run --suite evals/edd/architecture_routing.yaml --model scripted
  ${CLI_BIN} eval ci --threshold-routing 95 --out out/reports
`;
    case 'agents':
      return `
${CLI_BIN} agents generate|install|status|launch-prompt

  Thin host stubs and launch vs skills-only.

  ${CLI_BIN} agents status
  ${CLI_BIN} agents launch-prompt --skill agent-tdd --project demo
  ${CLI_BIN} agents launch-prompt --skill agent-tdd --project demo --worktree ../demo-wt-tdd
  ${CLI_BIN} subagents status   (alias)
`;
    case 'commands':
      return `
${CLI_BIN} commands generate|install

  Inner-loop slash commands from Jobs-for-today (Claude + Cursor).
  Does not change always-on AGENTS.md / measure-context.

  ${CLI_BIN} commands generate
  ${CLI_BIN} commands install
`;
    case 'loops':
      return `
${CLI_BIN} loops [status|setup|sync|apply|preview] [dir] [--write] [--json]

  Quality-loop DSL in .waykit/loops.yaml. Prompt bodies stay in the kit and
  resolve on apply. wk owns the Pulumi program. Each repo keeps only the DSL.

  status            Report DSL loops, dashboard MCP, live IDs, and recorded IDs (default)
  setup             Print the DSL; --write fills .waykit/loops.yaml (never overwrites)
  preview           pulumi preview for this repo's kit stack
  apply             pulumi up for this repo's kit stack
  sync              Write live Automation UUIDs into .waykit/loops-state.yaml
  --json            Machine-readable findings

  ${CLI_BIN} loops status .
  ${CLI_BIN} loops setup --write
  ${CLI_BIN} loops apply
  ${CLI_BIN} loops sync .
  ${CLI_BIN} automations status   (alias)

  Connect GitHub, Linear, PostHog, Cloudflare Observability, and SonarQube on cursor.com/agents.
  ${CLI_BIN} mcp --install does not wake Cloud Agent sessions.
`;
    case 'tdd-guard':
      return `
${CLI_BIN} tdd-guard [hook|install|enable|disable] [dir]

  Mechanical red-before-green gate for Cursor and Claude Code, inspired by TDD Guard.

  (no args / hook)  Read hook JSON on stdin and allow or deny the tool
  install           Write .cursor/hooks.json, .cursor/hooks/waykit-tdd-guard.sh and .claude/settings.json
  disable|enable    Session toggle (also WAYKIT_TDD_GUARD=0)

  Claude users may still install the upstream plugin for LLM validation:
  https://github.com/nizos/tdd-guard
`;
    case 'hooks':
      return `
${CLI_BIN} hooks [hook|install|enable|disable|allowlist|rotate-otel-log] [dir]

  Opt-in host hooks beyond TDD Guard (format after edits, Stop verify nudge,
  optional skill-invocation telemetry). Composes with tdd-guard; never replaces it.

  (no args / hook)       Read hook JSON on stdin (PostToolUse format / Stop / Skill)
  install                Write Cursor + Claude hooks (.cursor/hooks/waykit-host-hooks.sh)
  install --with-telemetry
                         Also wire PreToolUse skill-id events (no secrets)
  disable|enable         Session toggle (also WAYKIT_HOST_HOOKS=0)
  allowlist suggest      Recommend Claude Bash/MCP allowlist (starter or session history)
  allowlist apply        Write to .claude/settings.local.json (default) or --project settings.json

  rotate-otel-log        Cap ~/.cursor/hooks/cursor_otel_hook.log and keep older copies
  Opt out without editing kit prose: wk hooks disable, WAYKIT_HOST_HOOKS=0,
  or Claude .claude/settings.local.json. Docs: SOPs/host-hooks.md, docs/hosts.md
`;
    case 'otel':
      return `
${CLI_BIN} otel probe
${CLI_BIN} otel apply
${CLI_BIN} otel collect
${CLI_BIN} otel sync

  probe: send a test OTLP trace to Grafana Cloud. Reads
  ~/.config/waykit/grafana/ingest.env when the shell has no GRAFANA_CLOUD vars.
  apply: read GRAFANA_URL and GRAFANA_SERVICE_TOKEN, create ingest credentials,
  write dashboard JSON under grafana/, write collector files under
  ~/.config/waykit/grafana, and on macOS install a LaunchAgent that keeps
  the collector running after login. Missing or wrong tokens fail visibly.
  collect: start otelcol-contrib with collector.yaml and ingest.env. Do not
  export GRAFANA_CLOUD_* first. The LaunchAgent runs collect.sh in the background.
  sync: poll Cloud Agent runs from the Cursor API and write token and status
  logs to Grafana when usage is recorded. Needs CURSOR_OTEL_API_TOKEN,
  CURSOR_API_KEY, or CURSOR_TOKEN.
  Conversation content stays off. Repeat runs do not double-count.
  Never paste the token into git or Linear.
  Docs: SOPs/coding-agent-observability.md
`;
    case 'bootstrap':
      return `
${CLI_BIN} bootstrap [dir]

  Day-1 one-shot: init + core skills + TDD Guard hooks + host agent stubs.

  --mcp <profile>   Profile from mcps/profiles/ (default: default)
  --host <ids>      cursor, claude, copilot, antigravity, or all

  Then: ${CLI_BIN} job suggest "<what you are doing>"
`;
    case 'job':
      return `
${CLI_BIN} job suggest "<symptom>" [--json]
${CLI_BIN} jobs list [--json]

  Route a natural-language symptom to a Jobs-for-today id and skill.
  Source of truth: docs/today-jobs.md. Prefer this before opening the feature lifecycle.

  ${CLI_BIN} job suggest "CI build failed on main"
  ${CLI_BIN} jobs list
`;
    case 'status':
      return `
${CLI_BIN} status [dir] [--json]

  One report: consumer align, agents launch mode, and kit context budget.
`;
    default: {
      const _exhaustive: never = topic;
      return KIT_HELP;
    }
  }
}

export function printKitHelp(
  log: (msg: string) => void = console.log,
  topic: KitHelpTopic = 'overview'
): void {
  if (topic === 'overview') {
    log(formatCliBanner());
    log(
      `${pc.cyan('  ◇')}  ${pc.dim('TTY:')} ${pc.white(CLI_BIN)} ${pc.dim('opens the menu · scripts keep the same verbs')}`
    );
    log(KIT_HELP);
    return;
  }
  log('');
  log(`${pc.bold(pc.cyan('◆'))} ${pc.bold('WAYKIT')} ${pc.dim('-')} ${pc.dim(topic)}`);
  log(topicHelp(topic));
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function stackMessage(err: unknown): string {
  return err instanceof Error ? (err.stack ?? err.message) : String(err);
}

export { formatUnknownCommand };

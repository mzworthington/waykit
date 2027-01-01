# Changelog

## 2027-01-01

### 🚀 Features

- *(observability)* Default agent traces to Grafana Cloud (MZW-249) (#191)
- *(observability)* Apply Cursor-first Grafana dashboards and keep the collector alive
- *(observability)* Add model, token, and chart widgets to agent dashboards
- *(observability)* Sync Cloud Agent run tokens into Grafana logs

### 🐛 Bug Fixes

- *(deps)* Patch domutils glob and minimatch advisories
- *(observability)* Send a valid Grafana probe and isolate log tests (MZW-250) (#192)

## 2026-12-29

### 🧰 Maintenance & Dependencies

- *(deps-dev)* Bump the npm-dev-minor-patch group across 1 directory with 9 updates (#186)
- *(deps)* Bump the npm-prod-minor-patch group across 1 directory with 4 updates (#187)

## 2026-12-26

### 🧰 Maintenance & Dependencies

- *(deps)* Bump es-toolkit (#189)

## 2026-12-21

### 🚀 Features

- *(loops)* Wake vendor-pr from alerts and stagger Monday (#185)
- Improve pipelines for waykit

### 🐛 Bug Fixes

- *(ci)* Keep quality-loops in getSop and run unit tests on commit
- *(security)* Use trustedBin for pulumi and pin dependabot-auto-merge actions

### ⚙️ Refactoring & Performance

- *(ci)* Move dependabot check waiting into a tested script

## 2026-12-20

### 🚀 Features

- *(skills)* Require catalog tests to assert observable behavior
- *(cli)* Make quality-loop status easier to scan
- *(loops)* Keep Cursor + Pulumi path off by default
- *(loops)* Sync live catalog automation IDs into overlay status
- *(loops)* Pin filing automations to Composer 2.5
- *(loops)* Keep repo DSL and kit-owned Pulumi apply

### 🐛 Bug Fixes

- *(ci)* Fetch the base uv manifest without checking out code
- *(deps)* Pin semver past the range-parsing ReDoS
- *(ci)* Install the Cursor SDK stub without generated postinstall files
- *(ci)* Typecheck the kit without the generated Cursor SDK
- *(sops)* Restore quality-loops spend phrase and jobs picker command

### 🧰 Maintenance & Dependencies

- Auto-merge Dependabot development dependency PRs
- Ignore backup files
- *(mcp)* Restore the default kit server set
- Ignore Pulumi loop stacks and keep quality-loops in getSop

## 2026-12-16

### 🐛 Bug Fixes

- *(deps)* Override css-what to 8.1.0 (#183)

## 2026-12-15

### 🚀 Features

- *(git)* Reject non-conventional subjects before slow pre-commit checks
- *(context)* Keep planning turns free of duplicated rules and checks
- *(sops)* Add session hygiene SOP (MZW-233) (#172)
- *(skills)* Ship/verify gate + product-verification template (MZW-234, MZW-235) (#177)
- *(hooks)* Add opt-in host hooks beyond TDD (#178)
- *(skills)* Gotchas gate, triggers, and progressive disclosure (#175)
- *(sops)* Worktree SOP and agent-teams no-go ADR (MZW-245, MZW-246) (#176)
- *(commands)* Export daily wk jobs as host commands (MZW-240) (#174)
- *(sops)* Hard COMPLETE stop for challenge-before-ship (MZW-236) (#173)

### 🐛 Bug Fixes

- *(ci)* Publish Pages from a finished job and drop stale handshake checks
- *(models)* Register agent-ship in model catalog (MZW-234) (#179)
- *(observability)* Keep coding-agent SOP under getSop limit (#180)
- *(models)* Route agent-ship to implement class (#181)
- *(handover)* Align challenge gate test with debug gotcha (#182)

## 2026-12-14

### 🐛 Bug Fixes

- *(edd)* Harden live safety and skills-only cases (#170)
- *(edd)* Stabilize live intake SOP and skills-only security (#171)

## 2026-12-09

### 📚 Documentation

- *(copy)* Add repo-fact, preachy-strawman, and post-asset checks

## 2026-12-07

### 🚀 Features

- *(skills)* Require foreign-target checks for target-gated Rust code

### 🐛 Bug Fixes

- *(deps)* Override dompurify >= 3.5.1

## 2026-12-03

### 🧰 Maintenance & Dependencies

- Fix deps

## 2026-12-01

### 🚀 Features

- *(rust)* Add new evaluation profiles for Rust review and porting skills

## 2026-11-30

### 🚀 Features

- *(skills)* Add practitioner essay track and product voice packs
- *(kit)* Add job suggest/bootstrap and deepen thin stack skills with anti-patterns
- *(profile-prose-lint)* Enhance Markdown linting with markdownlint-cli2 integration

### 🐛 Bug Fixes

- *(css)* Update landing page section selector for border styling
- *(web)* Sync landing docs tests with bootstrap and job commands (#169)

### 📚 Documentation

- Record the boundaries check, pnpm pin, and MCP stamp

## 2026-11-29

### 🚀 Features

- Copy improvements
- *(skills)* Keep copy edits out of the functional test loop
- *(skills)* Always suggest a conventional commit subject
- *(site)* Show align, loop tickets, and AdviceLens gate on Used-in (MZW-209)
- *(skills)* Install the core profile by default (MZW-207)

### 🐛 Bug Fixes

- Close Sonar PATH, regex, and assertion findings
- *(tdd-guard)* Install the hook with a [[ executable test
- *(infra)* Give Pulumi install wrappers for pnpm and npm (#165)
- *(infra)* Keep pulumi tool wrappers owner-only
- *(site)* Name the Used-in status section without calling the product Kit (MZW-209)
- *(docs)* Restore the homepage release-bar line
- *(loops)* Restore the comma in the work-picker merge ban

### 🧪 Testing

- *(eval)* Name a missing required pattern (MZW-208)

## 2026-11-28

### 🚀 Features

- *(skills)* Keep homepage leads from reciting the list below

## 2026-11-27

### 🚀 Features

- *(boundaries)* Fail the check when a layer import is forbidden
- *(review)* Say how many findings were dropped (MZW-190)

### 🐛 Bug Fixes

- *(install)* Refuse a pnpm that is not the pinned version
- *(ci)* Let packageManager be the only pnpm pin
- *(mcp)* Drop an unstamped kit server when composing a profile
- *(mcp)* Record composed server keys on the project stamp
- *(loops)* Stop a second implementer when the issue is already on main
- Commit Cloudflare account and zone ids (MZW-195)
- Pin pnpm for consumer align
- *(ci)* Read consumer align pnpm from the kit packageManager

## 2026-11-22

### 🧰 Maintenance & Dependencies

- *(deps)* Bump the npm-minor-patch group with 8 updates

## 2026-11-16

### 🐛 Bug Fixes

- *(sops)* Keep one implementer per Linear ticket (#161)

## 2026-11-15

### 🧰 Maintenance & Dependencies

- *(deps-dev)* Bump jsdom from 30.1.2 to 31.0.0
- *(deps)* Bump astro
- *(deps)* Bump the npm-minor-patch group across 1 directory with 11 updates

## 2026-11-10

### 🚀 Features

- Copy skills using Diátaxis framework

## 2026-11-08

### 🐛 Bug Fixes

- *(deps)* Commit cursor SDK stub so Dependabot can resolve workspace link (#154)
- *(deps)* Correct cursor SDK stub so pnpm install and tsc both pass (#155)

## 2026-11-06

### 🐛 Bug Fixes

- *(deps)* Pin minimatch 11.0.5 past the globparts advisory

## 2026-11-05

### 🐛 Bug Fixes

- *(deps)* Pin glob 14.0.3 past the abort-walk advisory

## 2026-11-01

### 🚀 Features

- *(edd)* Grade skills-only routing on a live model (MZW-72)

### 🐛 Bug Fixes

- *(edd)* Type the skills-only assertion message

### 📚 Documentation

- *(site)* Name Waykit on the homepage and in the docs (MZW-93)

## 2026-10-27

### 🐛 Bug Fixes

- *(deps)* Pin DOMPurify, undici, and fast-uri advisories

## 2026-10-25

### 🐛 Bug Fixes

- *(edd)* Retry live CLI 503s and route PR titles to get_sop

### ⚙️ Refactoring & Performance

- *(quality-loops)* Generate the Cursor Pulumi SDK on install

## 2026-10-24

### 🚀 Features

- *(quality-loops)* Declare Cursor automations in Pulumi

### 🐛 Bug Fixes

- *(quality-loops)* Install the Pulumi program with the kit

## 2026-10-18

### 🚀 Features

- *(mcp)* Add the public build monitor to default

### ⚙️ Refactoring & Performance

- *(quality-loops)* Enhance vendor PR handling and update documentation

### 🧰 Maintenance & Dependencies

- *(deps)* Bump the npm-minor-patch group across 1 directory with 10 updates

## 2026-10-17

### 🚀 Features

- *(skills)* Treat a skipped hook path as a failed pre-commit

### 🐛 Bug Fixes

- *(edd)* Retry a timed-out judge CLI once
- *(deps)* Land open dependency updates and patched advisories
- *(deps)* Pin the remaining waykit advisories

### 🧰 Maintenance & Dependencies

- *(deps)* Bump mermaid from 12.0.0 to 12.1.0 (#138)
- *(deps-dev)* Bump @types/node from 26.6.2 to 26.6.4 (#137)
- Keep Dependabot lockfile updates with the manifest

## 2026-10-03

### 🚀 Features

- *(sops)* Hold handover to the Sonar default profile

## 2026-10-01

### 🐛 Bug Fixes

- *(deps)* Pin DOMPurify to 3.4.16

### 🧰 Maintenance & Dependencies

- *(deps)* Apply open Dependabot version bumps

## 2026-09-22

### 🧰 Maintenance & Dependencies

- Sonar auto analysis

## 2026-09-21

### 🚀 Features

- *(sops)* Route Cloud Agent traces to SigNoz Cloud (MZW-123) (#105)

### 🐛 Bug Fixes

- *(edd)* Route host-subagent SOP opens to get_sop

### 🧰 Maintenance & Dependencies

- Exclude workflows from sonar
- Publish existing test coverage to SonarCloud
- Use SONARQUBE_API_TOKEN and SONARQUBE_ORG for SonarCloud
- Keep test files out of coverage reports
- Omit test folders, scripts, and Vite from coverage

## 2026-09-20

### ⚙️ Refactoring & Performance

- *(edd)* Update descriptions for get_sop and get_entity tools

### 🧰 Maintenance & Dependencies

- *(deps)* Batch dependabot updates (#117)
- *(edd)* Update installation method for cursor-agent in live workflow

## 2026-09-19

### 🐛 Bug Fixes

- *(sops)* Source SigNoz compose password from env (#104)

### ⚙️ Refactoring & Performance

- *(kit)* Write one host-pointer stub to all IDE entry points (#106)

### 🧰 Maintenance & Dependencies

- *(edd)* Fail scheduled live EDD when the key is missing (MZW-30) (#107)

## 2026-09-18

### 🚀 Features

- *(mcp)* Add opt-in SigNoz profile for agent tokens (MZW-122) (#102)
- *(sops)* Send coding-agent traces to community SigNoz

### 🐛 Bug Fixes

- *(ci)* Retry changelog push when main advances (#103)

## 2026-09-17

### 🐛 Bug Fixes

- *(mcp)* Keep quality-loops inside get_sop and scannable CI reports (#101)
- *(web)* Put kit-map evals on a ring outside MCP
- *(align-ci)* Create ~/.local/share before moving the kit checkout

### 🧰 Maintenance & Dependencies

- Cleanup seo
- Improved badges

### 📚 Documentation

- *(readme)* Lead with homepage value and loops image

## 2026-09-16

### 🚀 Features

- *(cli)* Operate quality-loop Automations from wk (MZW-121) (#99)
- Improved homepage
- Homepage improvements
- Tweak graphic ordering
- *(sops)* Cap quality-loop automation spend with cron and skip_unless

### 🐛 Bug Fixes

- *(web)* Finish homepage catalog after release-bar copy (#100)

## 2026-09-15

### 🚀 Features

- Sonarqube skills and mcp
- *(sops)* Close quality loops through Linear (MZW-108)
- *(sops)* File a Linear ticket from a Lighthouse drop (MZW-112) (#94)
- *(sops)* Keep Dependabot and CodeQL on vendor PRs (MZW-113)
- *(sops)* Land Dependabot and CodeQL vendor PR loop (MZW-113)
- *(sops)* File Linear bugs from Cloudflare RUM breaks (MZW-114)
- *(sops)* Land RUM break Linear ticket loop (MZW-114)
- *(sops)* File typed Linear tickets from Sonar findings (MZW-115)
- *(sops)* Land Sonar finding Linear ticket loop (MZW-115)
- *(sops)* Keep the backlog grouped without cloning drafts (MZW-116)
- *(sops)* Land backlog hygiene without cloning drafts (MZW-116)
- *(quality-loops)* Play allowlisted tickets as draft PRs (MZW-117)
- *(quality-loops)* Land work picker draft PR loop (MZW-117)
- *(web)* Keep the light paper colour theme on the public site
- Website ux

### 🐛 Bug Fixes

- *(sops)* Drop duplicated vendor-PR catalog cases (MZW-113)
- *(kit-knowledge)* Return complete quality-loop SOP

## 2026-09-14

### 🚀 Features

- Conclude with goal and implementation

## 2026-09-13

### 🐛 Bug Fixes

- *(ci)* Regenerate lockfile and land remaining npm bumps (#90)
- *(edd)* Keep weekly live suites running and report failed cases on Actions
- *(edd)* Accept live Cloudflare Code Mode JS and retry CLI timeouts

### 🧰 Maintenance & Dependencies

- *(deps)* Bump astro from 7.2.10 to 7.3.2 (#89)
- *(deps-dev)* Bump vitest from 4.1.11 to 5.0.0 (#82)
- *(deps)* Bump posthog-js from 1.425.1 to 1.429.1 (#86)
- *(deps)* Bump zod from 4.5.4 to 4.6.1 (#88)

## 2026-09-12

### 🧰 Maintenance & Dependencies

- *(deps-dev)* Bump vite from 8.2.1 to 8.2.2 (#74)
- *(deps-dev)* Bump @vitejs/plugin-react from 6.0.5 to 6.1.1 (#75)
- *(deps-dev)* Bump @types/node from 26.4.0 to 26.5.0 (#77)

## 2026-09-11

### 🚀 Features

- *(skills)* Deepen lang-python for readable tests and pydantic edges
- Alpine skill

## 2026-09-09

### 🚀 Features

- Map on homepage and removal of kt alias
- Hover focuses node on map

## 2026-09-07

### 🚀 Features

- Sonar mcp

### 🧰 Maintenance & Dependencies

- Move from node16 to 24

## 2026-09-06

### 🚀 Features

- Add dead-code pruning procedure and enhance complexity hotspot tracking in SOPs
- C++ skill

### 🐛 Bug Fixes

- *(sops)* Stop PostHog intake when MCP tools are missing (MZW-66) (#66)

### ⚙️ Refactoring & Performance

- Clarify TDD micro-loop and update routing for agent-tdd

### 🧰 Maintenance & Dependencies

- *(deps)* Bump mermaid from 11.16.1 to 11.17.2 (#81)
- *(deps-dev)* Bump tsx from 4.23.12 to 4.23.13 (#80)
- *(deps-dev)* Bump @testing-library/react from 16.3.2 to 16.3.3 (#79)
- *(deps)* Bump actions/deploy-pages from 4 to 5 (#73)
- *(deps)* Bump actions/upload-pages-artifact from 3 to 5 (#72)
- *(deps)* Bump actions/configure-pages from 5 to 6 (#71)
- *(deps-dev)* Bump vitest from 4.1.10 to 4.1.11 (#76)
- *(deps-dev)* Bump @types/react-dom from 19.2.4 to 19.2.5 (#78)

## 2026-09-05

### 🚀 Features

- Improved CLI UX
- *(ci)* Add 'Repo doctor' step to CI workflow and enhance documentation for first-party adopters
- Enhance accessibility and UI components across the application
- Compelxity skills
- Update coding philosophy and complexity SOPs to enforce capability folder

## 2026-09-04

### 🚀 Features

- Add fleet align, wk version, and role skill line budget
- Wire Linear ticket workflow into commit and SOP routing
- Prefer uncommitted work on main for ticket execution
- Land fleet align, wk version, and role skill line budget
- Enhance pre-commit hook with context measurement and update contributing guidelines
- *(cli)* Emit stable JSON findings for align, doctor, and check (MZW-26)
- *(skills)* Treat filtered tests as a pre-commit failure
- *(mcp)* Restore the previous project profile after a session (MZW-28)
- *(align)* Compose kit default MCP when asked (MZW-23)
- *(subagents)* Add support for host subagent stubs and update related documentation
- *(subagents)* Introduce skills-only mode and update related documentation
- *(subagents)* Status, launch-prompt, and honest eval adapter
- *(evals)* Compare specialist vs skill-picker miss rates (MZW-73)
- *(cli)* Print ok/warn/fail on report commands
- *(cli)* Enhance report command output with color support and ANSI stripping

### 🐛 Bug Fixes

- *(evals)* Reject self-forbidden skill-trigger prompts before CI
- *(debug-ci)* Classify nested pnpm NO_PKG_MANIFEST as config-drift

### ⚙️ Refactoring & Performance

- Update AGENTS.md and evals to enhance clarity and structure

### 📚 Documentation

- Enhance documentation for consumer CI and reusable workflows
- Clarify Windsurf's status as rules-only and update related documentation
- Update SKILL.md to clarify trunk-based pipeline requirements and GitHub PR behavior
- *(handshake)* Point operators at host-subagent launch (MZW-57)
- *(sops)* Treat wrap-up as confirming recommended intake rows (MZW-66)

### 🧪 Testing

- *(edd)* Route failed Actions jobs to debug SOP
- *(evals)* Fail PostHog intake until skill pointers exist (MZW-62)

## 2026-09-03

### 🚀 Features

- Enhance AGENTS.md and SOPs/conventional-commits.md with updated guidelines on commit types and PR titles; add model routing references in various documents
- Implement commit-msg hook for conventional commit validation
- Cli documentation
- Add zsh and bash tab-completion support to CLI
- Add installation of live shell completions for zsh and bash
- Enhance documentation for consumer align and add related commands to CLI help
- Add 'Used on our own product repos' section to documentation
- Add agent-user-stories skill and related evaluations to enhance user story management
- Add new evaluations for operator user stories
- Introduce hypothesis-driven development SOP
- Add PostHog MCP support for analytics and flags
- Enhance PostHog integration

### 🐛 Bug Fixes

- Update agent-user-stories documentation

### ⚙️ Refactoring & Performance

- Update documentation for hypothesis-driven development and lifecycle

### 🧰 Maintenance & Dependencies

- Update documentation and configuration for EDD

## 2026-09-02

### 🚀 Features

- Improve seo
- Convert react to astro to build up and prove out new skills and mcps (#52)
- Add static site build step and enhance documentation structure
- Implement provider error handling and progress tracking in EDD evaluation
- *(edd)* Add http/cli/heuristic judge completion backends (#53)

### 🐛 Bug Fixes

- *(edd)* Update CLI and evaluation run configurations
- *(TodayJobs)* Update button text and aria attributes for better accessibility and functionality

### ⚙️ Refactoring & Performance

- Update theme colors and improve layout styles across components
- *(edd)* Unify evaluation styles and enhance CLI integration
- *(edd)* Streamline agent driver logic and improve evaluation style handling
- Rename Agent Lifecycle Kit to Waykit across all files for consistency and clarity

### 🧰 Maintenance & Dependencies

- Update site URLs and improve SEO metadata

### 📚 Documentation

- Enhance kit map authoring guide and update related documentation
- *(edd)* Update README and SOPs to clarify live goldens and CI seed usage
- Clarify installation process and update terminology for skill-trigger evaluations
- Update references from Agent Lifecycle Kit to Waykit, enhancing clarity and consistency across documentation
- Update AGENTS.md and SOPs/release.md for clarity on stack rules and release procedures; add new evaluation case for CI/CD pipeline

## 2026-09-01

### 🚀 Features

- *(evals)* Cover missing skills and kit-knowledge get_handover (#31)
- Cleanup index.html
- Add analytics
- *(lang-typescript)* Enforce strict typing rules and add anti-pattern evaluations
- *(cloudflare)* Integrate Cloudflare operations into the agent lifecycle kit
- Improve UX on index.html
- *(release)* Wire git-cliff changelog and GitHub Releases (#32)
- *(install)* Prefer SHA-256 verified install over curl|sh (#34)
- *(ontology)* Typed kit index, knowledge getters, and memory allowlist (#47)
- Ontology
- Migrate site to React
- Add new asset images for the web application

### 🐛 Bug Fixes

- Update analytics script source and configuration in 404.html and index.html
- Remove unnecessary send parameter from analytics script in 404.html and index.html
- *(release)* Version-scope GitHub release notes and sync tags (#45)
- Track kit site assemble sources for Pages deploy (#48)

### 🧰 Maintenance & Dependencies

- *(edd)* Remove otelop demo shell, keep closed-loop kit spans (#30)
- *(security)* SECURITY, CONTRIBUTING, Dependabot, and CodeQL (#37)
- Fold promote into verify and drop redundant EDD workflow (#43)
- Update package.json scripts and improve README clarity

### 📚 Documentation

- *(philosophy)* Add applicability opt-out and seed kit ADRs (#36)
- Refresh kit value review and track open findings (#44)

## 2026-08-31

### 🚀 Features

- Harden and streamline setup, including one line install
- Enhance cursor configuration handling in MCP and project initialization
- *(edd)* Agent eval depth metrics, safety, and dataset hygiene
- *(site)* Today job flow, stronger demo, and first-session onboarding (#25)
- *(edd)* Otelop via mise, shadow eval CLI, and OTel fixtures (#28)
- *(debug)* Promote IDE agent misses to EDD via debug and lessons (#29)

### 🐛 Bug Fixes

- Update installation instructions to use sh instead of bash for improved compatibility
- *(site)* Mobile job command copy and balanced job grid (#26)
- *(site)* Lock Around the eval loop to a 2x2 grid (#27)

### 🧰 Maintenance & Dependencies

- Remove obsolete .skill-lock.json file as part of cleanup
- Publish meaningful GitHub Actions job summaries (#24)

## 2026-08-30

### 🚀 Features

- Tweak styling
- Index.html performance improvement
- *(evals)* Add Eval-Driven Development (EDD) harness
- *(evals)* Enrich EDD Markdown reports with failure traces
- *(mcp)* Thin bootstrap and kit-knowledge context split
- *(skills)* Encode human-centric voice in agent-copy
- *(skills)* Wire agent-copy into docs and orchestration routing
- *(eval)* Enhance eval scripts and datasets for improved routing and knowledge evaluation
- *(site)* Add lifecycle section and diagrams to enhance documentation

### 🐛 Bug Fixes

- *(site)* Restore full-bleed interactive D3 constellation
- *(site)* Restyle Start here docs as a readable path grid
- *(site)* Update 404 page and links for EDD guide

### 🧰 Maintenance & Dependencies

- *(site)* Update links and metadata for Eval-Driven Development

### 📚 Documentation

- Put Eval-Driven Development front and center
- *(edd)* Polish EDD links, copy, and report path consistency
- Lead with product value and EDD as the agentic default

### 🎨 Styling

- *(site)* Humanize landing copy and soften AI-default visuals
- *(site)* Align EDD badge color with teal palette
- *(site)* Update layout and spacing for improved responsiveness and consistency

## 2026-08-28

### 🚀 Features

- Improve evals and scripts
- Implement comprehensive evaluation benchmark suites and individual skill-level test definitions
- Implement security and supply chain audit tools with CI integration and anti-pattern evaluation suites
- Add SKILL.md frontmatter validation, high-entropy secret detection, external skill pinning, and pre-commit hook installation script.
- Implement husky-based git hooks, enforce stricter CI security, and add schema validation for evals
- Implement agent lifecycle kit with IDE configuration templates, skill trigger evaluation harness, and automated CI validation.
- Add co-located evaluation suites and standard documentation for agent skills
- Add kit CLI, new agent-copy skill, and revamp project documentation
- Configure GitHub Pages deployment workflow and add documentation link to README
- Add index.html landing page for GitHub Pages
- Homepage fun

### ⚙️ Refactoring & Performance

- Update CI actions to use tags and expand security scanner to support versioned pins
- Standardize agent bootstrap documentation paths and update lifecycle roles in README and workspace configuration

### 🧰 Maintenance & Dependencies

- Migrate package manager from npm to pnpm in scripts and CI workflow

## 2026-08-13

### 🚀 Features

- Fold TDD short loop and expand kit roles, profiles, MCPs

### 🐛 Bug Fixes

- Make agent-prune discoverable via model invocation

## 2026-08-10

### 📚 Documentation

- Require conventional titles for commits and PRs

## 2026-08-08

### 🧰 Maintenance & Dependencies

- Update .gitignore to exclude pnpm store database file
- Update .gitignore to include environment files and secrets

## 2026-08-07

### 🚀 Features

- Add agent-debug skill with hypothesis-driven SOP and tooling

## 2026-08-06

### 🚀 Features

- Update .gitignore to exclude upstream skills and enhance documentation for skills structure
- Add complexity hotspots SOP and extend agent-prune with complexity track

## 2026-08-03

### 🚀 Features

- Add MCP library with compose profiles and install wiring
- Expand MCP catalog with collab and project profiles
- Add Chrome DevTools, Cloudflare, Next.js, LinkedIn, Bitwarden, Polyglot MCPs
- Add Obsidian MCP to personal profile
- Add Raspberry Pi MCP via SSH to lab profile
- Sync official Cloudflare and Vercel skills via gh skill
- Add agent-adr for sparse MADR records under docs/ADRs
- Introduce dead-code pruning and pre-commit checks; update documentation for agent skills and handover process

## 2026-08-02

### 🚀 Features

- Treat tests as behavior catalog in lifecycle design
- Add agent-xfn for cross-functional quality tests
- Enforce behavior catalog and XFN across the lifecycle

## 2026-07-25

### 🚀 Features

- YAGNI coding

## 2026-07-24

### 🚀 Features

- Lifecycle role skills, language/framework profiles
- Lessons for learning loop, including retro
- Add csharp skill and rename dotnet skill

### ⚙️ Refactoring & Performance

- Update documentation for clarity and consistency; enhance coding philosophy with DDD, vertical slices, and clean code principles
- Rename and restructure AGENTS.md and GEMINI.md for clarity; update installation instructions and project integration guidance

# Voice: waykit.dev

Standing prefs for Waykit public site and operator docs. Load when drafting or auditing waykit.dev landing, README leads or Waykit launch essays.

# Waykit documentation and voice

Load `skills/agent-copy`, `skills/profile-docs` and `skills/profile-prose-lint`
from this repo (or `~/.agents/skills/…` when linked). This skill is the Waykit
calibration for human-facing prose.

Waykit speaks like a staff engineer handing another team a release bar for coding
agents: concrete jobs, thin context, no lab-coat theater.

## Tone

| Dimension | Target |
| --- | --- |
| Pragmatism vs academicism | 85% pragmatic. Commands and jobs for today over manifesto |
| Confidence vs humility | Direct. Name the gate. Do not call TDD or EDD easy |
| Formality vs casualness | Practitioner professional. No "KIT MESH · ONLINE" cosplay |
| Distance vs partnership | Peer engineer shipping the same bar humans already expect |

| Surface | Write |
| --- | --- |
| Feature | The concrete capability. "Give coding agents a release bar: grill, spec, TDD, XFN, audit, release." |
| Prerequisite | The requirement. "Git and Node 22+ on macOS or Linux." |
| Error | Failure, location, remediation. No "Oops" or "Sorry" |
| Procedure | Actor, action, condition, result |
| Empty state | Missing condition and next command |

## Public lead

Ordered jobs for waykit.dev hero / README lead. Each job is a sentence.

1. Give coding agents a release bar (written specs, red-green TDD, cross-functional checks).
2. Thin handshake and on-demand skills instead of fat always-on rules.
3. Feedback loops (CI, RUM, quality signals) that feed the next session.

Do not open with a framework verb triad. EDD stays labeled alpha when named in marketing. Sister products (ArchLens, SteerCo, …) belong under "Used on our own product repos", not in the hero lead. Prefer the words in `web/src/landing/copy.ts` when editing the live site.

## Where pages live

| Need | Path |
| --- | --- |
| Operator docs | `docs/` (rendered on waykit.dev) |
| Landing copy constants | `web/src/landing/copy.ts` |
| ADRs | `docs/ADRs/` |
| EDD guide | `docs/edd.md` |

Diátaxis folders apply when restructuring; keep existing routes resolving.

## Glossary

| Term | Meaning |
| --- | --- |
| Thin handshake | Minimal `AGENTS.md` + host pointers; skills load on demand |
| Jobs for today | Route the workflow to the actual job (bug vs feature vs EDD) |
| TDD Guard | Host hooks that block production writes until a failing test is recorded |
| EDD | Evaluation-Driven Development for prompts, skills and tool schemas (alpha) |

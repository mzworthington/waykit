# Voice: mzworthington.co.uk

Standing prefs for posts under `_posts/` on the personal site. Load when drafting or auditing those essays. Prefer memory MCP if it has a fresher note.

## Register

- First person. The author built the thing.
- Practitioner peer, not vendor brochure.
- British English (organise, behaviour, artefact).
- Scene-first cold open; product name bold once at the "I built **Product**" pivot.
- Title Case H2s are fine. Prefer spaced hyphen over em dash when editing.
- Screenshots and contrast Mermaid earn their place; alt text names UI state and sample.

## Structure

Follow the Practitioner essay spine in [formats.md](./formats.md). One thesis per post. Link Waykit / ArchLens / SteerCo docs for depth instead of embedding the manual.

## Repo & Asset Checks

- **Verify against source first:** When an essay describes a repo in the workspace, cross-check APIs, schedules, thresholds and hardware specs against the code before polishing prose.
- **Public demos only:** Only include `demo:` or live links for public, unauthenticated demos; never link private or auth-gated endpoints.
- **Slug, date and assets lock:** Keep frontmatter `date:`, `_posts/<slug>.md` and `/assets/<slug>/` aligned (`credibility-fixes.test.mjs` scans raw file text, including HTML comments).

## Sister products

One relationship sentence when another suite product is relevant. Do not let the sibling steal the lead or the closing CTA.

## Calibration samples

Recent posts that define the register:

- `2026-11-21-making-software-architecture-a-living-picture.md` (ArchLens)
- `2026-11-29-giving-coding-agents-a-release-bar.md` (Waykit)
- `2026-12-06-goals-funded-bets-and-team-shape-in-one-board-pack.md` (SteerCo)

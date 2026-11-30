# Formats

Length is a ceiling, not a target. Cut first. Front-load the payoff in every format.

## Landing / hero

- Brand (or product name) first on branded surfaces.
- One problem, one promise, one primary CTA. Optional secondary CTA that is a different verb, not a synonym.
- Support line adds the real mechanism, not a second slogan. It does not recite a feature list that already follows. The first sentence is the point. When the reader listed the jobs, each job is a sentence in that order. A tool they did not name stays on its card.
- Features: name the job, the mechanism, and (if real) the proof. No icon-row of adjectives. Screen and artifact names over a framework verb triad, unless the reader came for the framework.
- Primary CTA sits after that list when the list is why you would click. The headline stays above the list.
- Typical hero: headline ≤ 12 words, one support paragraph of a few short sentences, CTA 2–5 words, sentence case.

## Practitioner essay / launch post

Use for blog posts, "why I built X", and product launch narratives. Do not Diátaxis this format.

Default spine:

1. **Cold-open scene** - a concrete failure the reader recognises (disconnected steering tabs, fat agent rules, a lying wiki diagram). Not a thesis statement.
2. **2–4 numbered failure modes** - specific, parallel, short.
3. **One pivot** - "I built **Product** …" with demo and repo links in the same breath.
4. **Capability walk** - job + mechanism per section. Screenshots and contrast Mermaid when the argument is "disconnected vs united"; skip decorative diagrams.
5. **Optional origin / evolution** - only if it changes whether the reader tries the product. Otherwise link a deeper post or docs.
6. **Roadmap** - at most three concrete next steps with a mechanism. Cut soft futures.
7. **Close** - try/source CTA plus one new implication. Do not rewrite the opening.

Rules:

- **One thesis per post.** Lifecycle detail, flag tables and CLI encyclopedias belong in docs.
- First person is fine. Title Case H2s are fine on personal blogs.
- Sister products get one relationship sentence; their jobs stay on their site.
- Frameworks (EDGE, DDD, Team Topologies, …) belong after the product is clear, usually in a later section or an operating-model page - never as the first two graphs.
- Screenshot alts name the UI state and sample ("SteerCo steering overview for Northwind Q3: …"), not "screenshot of the app".

## Release notes / changelog blurb

- Accuracy is [agent-docs](../../agent-docs/SKILL.md). This file is voice only.
- Lead with user-visible behavior, not ticket ids.
- Group by what changed for the reader (fixed, added, removed). Skip "We're excited to ship".
- One sentence of context only when the change is otherwise opaque.
- Do not invent metrics for "faster" or "more reliable".

## Product email / announcement

- Subject line is the payoff, not a teaser. Offer 2–3 subject variants.
- First line must stand if the rest is clipped.
- One ask. Links that are not the ask go after.
- No fake urgency. Real expiry dates are fine.

## Press release

- Sentence 1 is the job and the audience, not the framework stack.
- Graf 2 may name the gap in existing tools. Operating-model glossary comes after "not another system of record" (or equivalent).
- Sister products: one relationship sentence. Do not share a visual language claim unless that is the point of the release.
- Availability and contact last. No "We're thrilled".

## Docs lead (README, landing narrative)

- What it is, who it is for, what to run first.
- No manifesto. Link deeper pages instead of stacking slogans.
- Keep glossary terms aligned with UI.

## Social / short post

- One idea. Specific number or mechanism if you have one; otherwise a concrete job.
- No engagement-bait questions. No "thread incoming" theater.
- Variants: 2–3 hooks labeled (direct / proof / status-quo).

## UI microcopy, empty states, errors

- Buttons and menus: verb-first, sentence case, 1–4 words.
- Empty state: what is missing, why it matters, the next action.
- Error: what happened, why if useful, what to do next. Never blame the user. Never show only an internal code.
- Confirmations: name the consequence ("Delete workspace? This cannot be undone."), not "Are you sure?"

## Sales one-pager / feature description

- Audience from [audiences.md](./audiences.md). Economic buyers get outcome and constraint; practitioners get mechanism.
- Proof adjacent to each claim, or a visible placeholder.
- CTA is a specific next step (book a walkthrough of X, run the quickstart), not "Get started" unless that is the label on the button.

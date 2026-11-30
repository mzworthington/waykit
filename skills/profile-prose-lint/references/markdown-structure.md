# Markdown structure checklist

Load this before writing or rewriting Markdown. Pair with Vale tone rules from this profile. Prefer fixing structure while drafting, not after CI.

## Always

1. Blank line before and after every ATx heading (`#` … `######`) - MD022.
2. Blank line before and after fenced code blocks - MD031.
3. Blank line before and after lists - MD032.
4. One blank line max between blocks - MD012.
5. No trailing spaces - MD009.
6. File ends with a single newline - MD047.
7. Fenced blocks name a language (` ```bash `, ` ```ts `, ` ```mermaid `) - MD040.
8. Do not skip heading levels (`#` then `###`) - MD001.
9. Prefer ATx headings (`## Title`), not Setext underlines - MD003.
10. Unordered lists use `- ` consistently in a file - MD004.

## Usually off (see `.markdownlint-cli2.jsonc`)

- MD013 line length
- MD024 duplicate heading text
- MD033 inline HTML

## Front matter

YAML/TOML front matter is ignored via `frontMatter` in the config. The first content heading after front matter does not need to be line 1.

## Check

When the repo has the profile installed:

```bash
markdownlint-cli2 "**/*.md" "#node_modules"
```

Scope the glob to the trees the gate covers until the corpus is clean.

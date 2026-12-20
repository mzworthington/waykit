import fs from 'node:fs';
import path from 'node:path';
import {
  automationPrompt,
  loadPromptLibrary,
  type QualityLoopAutomation,
  type QualityLoopCatalog
} from './catalog.js';
import { LOOPS_OVERLAY_REL, LOOPS_PACK_REL } from './status.js';

export { LOOPS_PACK_REL } from './status.js';

export type SetupQualityLoopsResult = {
  written: string[];
  preview: string;
};

function writeIfMissing(filePath: string, body: string): boolean {
  if (fs.existsSync(filePath)) return false;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, body, 'utf8');
  return true;
}

function repoLine(item: QualityLoopAutomation, repo: string): string {
  if (item.repo === 'none') return 'No repository (MCP / Linear only).';
  if (item.repo === 'environment') {
    return `Multi-repo environment that includes ${repo} (work picker opens a draft PR).`;
  }
  return `Single repository: ${repo}.`;
}

function spendingUrl(catalog: QualityLoopCatalog): string {
  return catalog.dashboard.spending ?? 'https://cursor.com/dashboard?tab=spending';
}

function spendIntro(catalog: QualityLoopCatalog): string {
  return `Cursor has no per-Automation token cap. Set a monthly Cloud Agent spend limit at ${spendingUrl(catalog)}. Paste the listed cron; do not pick the hourly preset. Event loops must skip immediately when skip_unless is not met.`;
}

function capLines(item: QualityLoopAutomation): string {
  const lines = [`Cap: at most ${item.maxItemsPerRun} item this run, then stop.`];
  if (item.cron) {
    lines.push(`Cron (UTC): \`${item.cron}\`. Do not replace this cron with an hourly expression.`);
  }
  if (item.skipUnless) {
    lines.push(
      `Skip unless: ${item.skipUnless}. If that is not met, stop immediately — do not list Linear or scan the repo.`
    );
  }
  return lines.join('\n');
}

function loopPrompt(
  catalog: QualityLoopCatalog,
  prompts: Map<string, string>,
  item: QualityLoopAutomation
): string {
  const skip = item.skipUnless
    ? ` Skip unless: ${item.skipUnless}. If that is not met, stop immediately without Linear.`
    : '';
  return `${automationPrompt(catalog, prompts, item)}\n\nCap: at most ${item.maxItemsPerRun} item this run, then stop.${skip}`;
}

function loopFileBody(
  catalog: QualityLoopCatalog,
  prompts: Map<string, string>,
  item: QualityLoopAutomation,
  repo: string
): string {
  return `# ${item.name}

Trigger: ${item.trigger}
Repo: ${repoLine(item, repo)}
MCP: ${item.mcp.join(', ')}
Opens PR: ${item.opensPr ? 'draft only' : 'no'}
${capLines(item)}

Paste this prompt into one Cursor Automation. Prefix is required on every loop.

\`\`\`text
${loopPrompt(catalog, prompts, item)}
\`\`\`
`;
}

function overlayBody(catalog: QualityLoopCatalog, repo: string): string {
  const ids = catalog.automations.map((item) => `  ${item.id}:`).join('\n');
  return `# Record Cursor Automation UUIDs from ${catalog.dashboard.automations} after you create them.
# wk loops status reads this file. Do not put secrets here.
project: ${repo}
automations:
${ids}
`;
}

function readmeBody(catalog: QualityLoopCatalog, repo: string): string {
  const rows = catalog.automations
    .map((item) => `- \`${item.id}\` — ${item.name} (${item.trigger}; ${item.mcp.join(', ')})`)
    .join('\n');
  return `# Waykit quality-loop Automations

Project: \`${repo}\`

Default path: create each Automation on the Cursor dashboard or with \`/automate\`. This pack is the kit catalog on disk.

1. Connect ${catalog.dashboard.mcp.join(', ')} on ${catalog.dashboard.agents} (team: ${catalog.dashboard.integrations}). \`wk mcp --install\` does not wake Cloud sessions.
2. Set a monthly Cloud Agent spend limit at ${spendingUrl(catalog)}. Cursor has no per-Automation token cap.
3. Paste \`AUTOMATE.md\` into Cursor \`/automate\`, or create one Automation per file at ${catalog.dashboard.automations}. Use the listed cron; do not pick the hourly preset.
4. Run \`wk loops sync\` to record live UUIDs, or paste dashboard UUIDs into \`overlay.yaml\`, then run \`wk loops status\`.

Skip the optional Cursor + Pulumi path. It is off by default. \`wk loops setup --write\` writes this pack only. Opt in later with \`WAYKIT_CURSOR_PULUMI=1\` in the Waykit clone if you want that path.

${rows}
`;
}

export function renderAutomatePrompt(
  catalog: QualityLoopCatalog,
  prompts: Map<string, string>,
  repo: string
): string {
  const loops = catalog.automations
    .map((item) => {
      return `### ${item.name} (\`${item.id}\`)

Trigger: ${item.trigger}
${repoLine(item, repo)}
Enable MCP: ${item.mcp.join(', ')}
${item.opensPr ? 'May open a draft PR only. Never merge.' : 'Do not open a PR from this loop.'}
${capLines(item)}

\`\`\`text
${loopPrompt(catalog, prompts, item)}
\`\`\`
`;
    })
    .join('\n');

  return `# Create quality-loop Automations for ${repo}

Use Cursor \`/automate\` or create them at ${catalog.dashboard.automations}. One Automation per source. Do not collapse every source into one job.

${spendIntro(catalog)}

Connect dashboard MCP first: ${catalog.dashboard.mcp.join(', ')} at ${catalog.dashboard.agents}. \`wk mcp --install\` rewrites local host files only; it does not wake this catalog.

Create these Cursor Automations for \`${repo}\`:

${loops}
`;
}

export function setupQualityLoops(opts: {
  catalog: QualityLoopCatalog;
  kitRoot: string;
  targetDir: string;
  write: boolean;
  repo: string;
}): SetupQualityLoopsResult {
  const prompts = loadPromptLibrary(opts.kitRoot);
  const preview = renderAutomatePrompt(opts.catalog, prompts, opts.repo);
  if (!opts.write) {
    return { written: [], preview };
  }

  const written: string[] = [];
  const files: Array<{ rel: string; body: string }> = [
    { rel: `${LOOPS_PACK_REL}/README.md`, body: readmeBody(opts.catalog, opts.repo) },
    { rel: `${LOOPS_PACK_REL}/AUTOMATE.md`, body: preview },
    { rel: LOOPS_OVERLAY_REL, body: overlayBody(opts.catalog, opts.repo) },
    ...opts.catalog.automations.map((item) => ({
      rel: `${LOOPS_PACK_REL}/${item.id}.md`,
      body: loopFileBody(opts.catalog, prompts, item, opts.repo)
    }))
  ];
  for (const file of files) {
    if (writeIfMissing(path.join(opts.targetDir, file.rel), file.body)) {
      written.push(file.rel);
    }
  }
  return { written, preview };
}

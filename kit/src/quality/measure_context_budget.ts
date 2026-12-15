import fs from 'fs';
import path from 'path';
import { cliOutcomeFromOk, printCliOutcome } from '../cli/outcome.js';

export const DEFAULT_TARGET_CHARS = 8000;

/** Compact form of the consumer routing table. Padded columns still count. */
export const ROUTING_TABLE_MARKER = '| Situation | Load |';

const ROUTING_TABLE_RE = /\|\s*Situation\s*\|\s*Load\s*\|/;

export function copiesKitRoutingTable(text: string): boolean {
  return ROUTING_TABLE_RE.test(text);
}

export interface ContextBudgetResult {
  ok: boolean;
  alwaysOnChars: number;
  targetChars: number;
  breakdown: {
    agents: number;
    handshake: number;
    cursorRules: number;
    claude: number;
    copilot: number;
    gemini: number;
    windsurf: number;
    philosophy: number;
    skillDescriptions: number;
  };
}

function fileChars(filePath: string): number {
  if (!fs.existsSync(filePath)) return 0;
  return fs.statSync(filePath).size;
}

function estimateTokens(chars: number): number {
  return Math.floor((chars + 3) / 4);
}

function skillDescriptionChars(skillsDir: string): number {
  if (!fs.existsSync(skillsDir)) return 0;
  let n = 0;
  for (const name of fs.readdirSync(skillsDir)) {
    const skillPath = path.join(skillsDir, name, 'SKILL.md');
    if (!fs.existsSync(skillPath)) continue;
    const text = fs.readFileSync(skillPath, 'utf8');
    const m = text.match(/^---\n([\s\S]*?)\n---/);
    if (!m) continue;
    const dm = m[1].match(/description:\s*>-\s*\n((?:[ \t].+\n)+)|description:\s*(.+)/);
    if (!dm) continue;
    const d = (dm[1] || dm[2] || '').replace(/^[ \t]+/gm, '').trim();
    n += d.length;
  }
  return n;
}

export interface WorkspaceRootBudget {
  root: string;
  agents: number;
  claude: number;
  cursorRules: number;
  copiesRoutingTable: boolean;
}

export interface WorkspaceContextBudget {
  ok: boolean;
  injectedChars: number;
  roots: WorkspaceRootBudget[];
}

export function measureWorkspaceContext(roots: string[]): WorkspaceContextBudget {
  const measured = roots.map((root) => {
    const agentsPath = path.join(root, 'AGENTS.md');
    const agentsText = fs.existsSync(agentsPath) ? fs.readFileSync(agentsPath, 'utf8') : '';
    return {
      root,
      agents: Buffer.byteLength(agentsText, 'utf8'),
      claude: fileChars(path.join(root, 'CLAUDE.md')),
      cursorRules: fileChars(path.join(root, '.cursorrules')),
      copiesRoutingTable: copiesKitRoutingTable(agentsText)
    };
  });
  const injectedChars = measured.reduce(
    (sum, root) => sum + root.agents + root.claude + root.cursorRules,
    0
  );
  return {
    ok: measured.every((root) => !root.copiesRoutingTable),
    injectedChars,
    roots: measured
  };
}

export function measureContextBudget(
  repoDir: string,
  targetChars: number = DEFAULT_TARGET_CHARS
): ContextBudgetResult {
  const breakdown = {
    agents: fileChars(path.join(repoDir, 'AGENTS.md')),
    handshake: fileChars(path.join(repoDir, 'templates', 'project-AGENTS.md')),
    cursorRules: fileChars(path.join(repoDir, '.cursorrules')),
    claude: fileChars(path.join(repoDir, 'CLAUDE.md')),
    copilot: fileChars(path.join(repoDir, '.github', 'copilot-instructions.md')),
    gemini: fileChars(path.join(repoDir, 'GEMINI.md')),
    windsurf: fileChars(path.join(repoDir, '.windsurfrules')),
    philosophy: fileChars(path.join(repoDir, 'CODING_PHILOSOPHY.md')),
    skillDescriptions: skillDescriptionChars(path.join(repoDir, 'skills'))
  };
  const alwaysOnChars = breakdown.agents + breakdown.handshake;
  return {
    ok: alwaysOnChars <= targetChars,
    alwaysOnChars,
    targetChars,
    breakdown
  };
}

export function printWorkspaceContext(result: WorkspaceContextBudget): void {
  console.log('Workspace context report');
  console.log('========================');
  for (const root of result.roots) {
    const flag = root.copiesRoutingTable ? ' copies routing table' : '';
    console.log(
      `${root.root}  ${root.agents + root.claude + root.cursorRules} chars${flag}`
    );
  }
  console.log('');
  console.log(`Injected estimate          ${result.injectedChars} chars (~${estimateTokens(result.injectedChars)} tokens)`);
  printCliOutcome(
    cliOutcomeFromOk(result.ok),
    'measure-context',
    result.ok ? 'no duplicated routing table' : 'a handshake copies the kit routing table'
  );
}

export function printContextBudget(result: ContextBudgetResult): void {
  const { breakdown, alwaysOnChars, targetChars, ok } = result;
  const targetTokens = Math.floor(targetChars / 4);
  console.log('Context budget report');
  console.log('=====================');
  console.log(`AGENTS.md                 ${breakdown.agents} chars (~${estimateTokens(breakdown.agents)} tokens)`);
  console.log(
    `project-AGENTS.md         ${breakdown.handshake} chars (~${estimateTokens(breakdown.handshake)} tokens)`
  );
  console.log(
    `.cursorrules              ${breakdown.cursorRules} chars (~${estimateTokens(breakdown.cursorRules)} tokens) [host pointer, not summed]`
  );
  console.log(
    `CLAUDE.md                 ${breakdown.claude} chars (~${estimateTokens(breakdown.claude)} tokens) [host pointer, not summed]`
  );
  console.log(
    `copilot-instructions.md   ${breakdown.copilot} chars (~${estimateTokens(breakdown.copilot)} tokens) [host pointer, not summed]`
  );
  console.log(
    `GEMINI.md                 ${breakdown.gemini} chars (~${estimateTokens(breakdown.gemini)} tokens) [host pointer, not summed]`
  );
  console.log(
    `.windsurfrules            ${breakdown.windsurf} chars (~${estimateTokens(breakdown.windsurf)} tokens) [host pointer, not summed]`
  );
  console.log(
    `CODING_PHILOSOPHY.md      ${breakdown.philosophy} chars (~${estimateTokens(breakdown.philosophy)} tokens) [on-demand only]`
  );
  console.log(
    `Skill descriptions sum    ${breakdown.skillDescriptions} chars (~${estimateTokens(breakdown.skillDescriptions)} tokens) [discovery]`
  );
  console.log('');
  console.log(`Always-on estimate        ${alwaysOnChars} chars (~${estimateTokens(alwaysOnChars)} tokens)`);
  console.log(`Target                    < ${targetChars} chars (~${targetTokens} tokens)`);
  console.log('Single-repo mode sums AGENTS.md plus the handshake template.');
  console.log('Pass workspace roots to sum AGENTS.md, CLAUDE.md, and .cursorrules the way Cursor does.');
  printCliOutcome(
    cliOutcomeFromOk(ok),
    'measure-context',
    ok ? 'always-on surface within 8KB' : 'always-on surface exceeds target'
  );
  if (ok) {
    console.log('Tip: zero full SOP/philosophy reads on typo/debug routes; use kit-knowledge MCP.');
  }
}

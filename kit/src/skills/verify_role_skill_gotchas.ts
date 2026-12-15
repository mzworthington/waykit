import fs from 'fs';
import path from 'path';
import { splitYamlFrontmatter, yamlScalar } from '../shared/yaml_frontmatter.js';

const GOTCHAS_HEADING = /^##\s+Gotchas\b/m;

export interface RoleSkillGotchasResult {
  ok: boolean;
  missing: string[];
  present: string[];
}

function hasGotchasConvention(skillDir: string, body: string): boolean {
  if (GOTCHAS_HEADING.test(body)) return true;
  return fs.existsSync(path.join(skillDir, 'references', 'gotchas.md'));
}

export function verifyRoleSkillGotchas(repoDir: string): RoleSkillGotchasResult {
  const skillsDir = path.join(repoDir, 'skills');
  const missing: string[] = [];
  const present: string[] = [];

  if (!fs.existsSync(skillsDir)) {
    return { ok: true, missing, present };
  }

  for (const base of fs.readdirSync(skillsDir).sort()) {
    const skillDir = path.join(skillsDir, base);
    const skillMd = path.join(skillDir, 'SKILL.md');
    if (!fs.existsSync(skillMd)) continue;
    const content = fs.readFileSync(skillMd, 'utf8');
    const split = splitYamlFrontmatter(content);
    if (!split) continue;
    if (yamlScalar(split.yaml, 'kind') !== 'role') continue;
    if (hasGotchasConvention(skillDir, split.body)) {
      present.push(base);
    } else {
      missing.push(base);
    }
  }

  return { ok: missing.length === 0, missing, present };
}

export function printRoleSkillGotchasResult(result: RoleSkillGotchasResult): void {
  for (const skill of result.missing) {
    console.error(
      `ERROR: role skill missing Gotchas convention: ${skill} (add ## Gotchas or references/gotchas.md)`
    );
  }
  if (!result.ok) return;
  console.log(
    `OK: role skills carry Gotchas convention (${result.present.length} skill(s))`
  );
}

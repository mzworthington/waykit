import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  formatInstalled,
  installSkillProfile,
  loadInstalledView,
  planSkillProfile,
  verifySkillProfiles
} from './skill_profile.js';

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

const CORE_LIST = [
  'Installed: core',
  'debug',
  'spec',
  'TDD',
  'cross-functional quality',
  'review',
  'pre-commit',
  'ship/verify'
].join('\n');

function tempHome(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-skills-'));
}

describe('skill profiles', () => {
  it('fresh core install lists the seven roles and omits Cloudflare, PostHog, infrastructure-as-code, and evals', () => {
    const home = tempHome();
    const { view } = installSkillProfile({ repoDir, homedir: home, profile: 'core' });
    const text = formatInstalled(view);
    assert.equal(text, CORE_LIST);
    assert.doesNotMatch(text, /Cloudflare|PostHog|infrastructure-as-code|evals|agent-cloudflare-ops|agent-posthog|profile-iac/);
    const cursor = path.join(home, '.cursor', 'skills');
    assert.equal(fs.lstatSync(path.join(cursor, 'agent-debug')).isSymbolicLink(), true);
    assert.equal(fs.existsSync(path.join(cursor, 'agent-tdd', 'SKILL.md')), true);
    assert.equal(fs.existsSync(path.join(cursor, 'agent-xfn')), true);
    assert.equal(fs.existsSync(path.join(cursor, 'agent-review')), true);
    assert.equal(fs.existsSync(path.join(cursor, 'agent-pre-commit')), true);
    assert.equal(fs.existsSync(path.join(cursor, 'agent-ship')), true);
    assert.equal(fs.existsSync(path.join(cursor, 'agent-spec')), true);
    assert.equal(fs.existsSync(path.join(cursor, 'agent-cloudflare-ops')), false);
    assert.equal(fs.existsSync(path.join(cursor, 'agent-orchestrator')), false);
    assert.equal(fs.lstatSync(path.join(home, '.claude', 'skills', 'agent-debug')).isSymbolicLink(), true);
    assert.equal(formatInstalled(loadInstalledView(repoDir, home)), CORE_LIST);
  });

  it('adds the Cloudflare pack the way an MCP profile is added and keeps the seven core roles', () => {
    const home = tempHome();
    installSkillProfile({ repoDir, homedir: home, profile: 'core' });
    const preview = formatInstalled(planSkillProfile(repoDir, home, 'cloudflare'));
    assert.match(preview, /agent-cloudflare-ops/);
    assert.equal(fs.existsSync(path.join(home, '.cursor', 'skills', 'agent-cloudflare-ops')), false);

    const { view } = installSkillProfile({ repoDir, homedir: home, profile: 'cloudflare' });
    assert.equal(
      formatInstalled(view),
      `${CORE_LIST}\nCloudflare\nagent-cloudflare-ops`
    );
    assert.equal(
      fs.existsSync(path.join(home, '.cursor', 'skills', 'agent-cloudflare-ops', 'SKILL.md')),
      true
    );
    assert.equal(fs.existsSync(path.join(home, '.cursor', 'skills', 'agent-debug', 'SKILL.md')), true);
    assert.doesNotMatch(formatInstalled(view), /PostHog|infrastructure-as-code|\nevals/);
  });

  it('installs the full set explicitly so a skill outside the core profile is available', () => {
    const home = tempHome();
    const { view } = installSkillProfile({ repoDir, homedir: home, profile: 'full' });
    const text = formatInstalled(view);
    assert.match(text, /^Installed: full/m);
    assert.match(text, /^debug$/m);
    assert.match(text, /^cross-functional quality$/m);
    assert.match(text, /^pre-commit$/m);
    assert.match(text, /^agent-orchestrator$/m);
    assert.match(text, /^Cloudflare$/m);
    assert.match(text, /^evals$/m);
    assert.equal(
      fs.existsSync(path.join(home, '.cursor', 'skills', 'agent-orchestrator', 'SKILL.md')),
      true
    );
    assert.equal(fs.existsSync(path.join(home, '.gemini', 'skills', 'agent-posthog', 'SKILL.md')), true);
  });

  it('leaves an unrelated skill directory in place when the core profile is installed', () => {
    const home = tempHome();
    const foreign = path.join(home, '.cursor', 'skills', 'react-best-practices');
    fs.mkdirSync(foreign, { recursive: true });
    fs.writeFileSync(path.join(foreign, 'SKILL.md'), '# keep\n', 'utf8');
    installSkillProfile({ repoDir, homedir: home, profile: 'full' });
    installSkillProfile({ repoDir, homedir: home, profile: 'core' });
    assert.equal(fs.readFileSync(path.join(foreign, 'SKILL.md'), 'utf8'), '# keep\n');
    assert.equal(fs.existsSync(path.join(home, '.cursor', 'skills', 'agent-orchestrator')), false);
    assert.equal(fs.existsSync(path.join(home, '.cursor', 'skills', 'agent-debug', 'SKILL.md')), true);
    assert.equal(formatInstalled(loadInstalledView(repoDir, home)), CORE_LIST);
  });

  it('names the core profile when nothing is installed yet', () => {
    const text = formatInstalled(loadInstalledView(repoDir, tempHome()));
    assert.match(text, /core profile/);
    assert.match(text, /wk skills core --install/);
  });

  it('accepts the infrastructure-as-code label and keeps the core roles in the plan', () => {
    const text = formatInstalled(planSkillProfile(repoDir, tempHome(), 'infrastructure-as-code'));
    assert.match(text, /^Installed: core$/m);
    assert.match(text, /^debug$/m);
    assert.match(text, /^pre-commit$/m);
    assert.match(text, /^infrastructure-as-code$/m);
    assert.match(text, /^profile-iac$/m);
    assert.match(text, /^framework-terraform$/m);
    assert.doesNotMatch(text, /^Cloudflare$/m);
  });

  it('rejects an unknown profile', () => {
    assert.throws(() => planSkillProfile(repoDir, tempHome(), 'nope'), /Unknown skill profile 'nope'/);
  });

  it('checks that committed profiles point at kit skills', () => {
    const result = verifySkillProfiles(repoDir);
    assert.deepEqual(result.errors, []);
    assert.equal(result.ok, true);
  });
});

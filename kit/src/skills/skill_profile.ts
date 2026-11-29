import fs from 'node:fs';
import path from 'node:path';

/** Names only. Lives under the user home, never in the kit checkout. */
export const SKILL_PROFILE_STAMP_REL = path.join('.local', 'share', 'waykit', 'skill-profile.json');

const HOST_SKILL_DIR_RELS = [
  path.join('.cursor', 'skills'),
  path.join('.claude', 'skills'),
  path.join('.gemini', 'skills')
] as const;

export interface SkillRole {
  id: string;
  label: string;
}

export interface SkillProfile {
  name: string;
  kind: 'base' | 'pack';
  label: string;
  description: string;
  roles: SkillRole[];
  skills: string[];
  allSkills: boolean;
}

export interface SkillCatalog {
  profiles: SkillProfile[];
}

export interface InstallState {
  base: string;
  packs: string[];
}

export interface InstalledPack {
  name: string;
  label: string;
  skills: string[];
}

export interface InstalledView {
  installed: boolean;
  base: string;
  roles: SkillRole[];
  packs: InstalledPack[];
  extraSkills: string[];
  skills: string[];
}

export interface SkillProfileVerifyResult {
  ok: boolean;
  errors: string[];
}

interface SkillProfileStamp {
  base: string;
  packs: string[];
  skills: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseRoles(raw: unknown, file: string): SkillRole[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    throw new Error(`${file} roles must be an array`);
  }
  return raw.map((entry) => {
    if (!isRecord(entry) || typeof entry.id !== 'string' || typeof entry.label !== 'string') {
      throw new Error(`${file} roles need id and label strings`);
    }
    return { id: entry.id, label: entry.label };
  });
}

function parseSkillIds(raw: unknown, file: string): string[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.some((id) => typeof id !== 'string')) {
    throw new Error(`${file} skills must be an array of skill ids`);
  }
  return raw;
}

function parseProfile(raw: unknown, file: string): SkillProfile {
  if (!isRecord(raw)) {
    throw new Error(`Invalid skill profile ${file}`);
  }
  const name = typeof raw.name === 'string' ? raw.name : '';
  const kind = raw.kind === 'base' || raw.kind === 'pack' ? raw.kind : undefined;
  if (!name || !kind) {
    throw new Error(`${file} needs name and kind (base or pack)`);
  }
  const label = typeof raw.label === 'string' ? raw.label : name;
  const description = typeof raw.description === 'string' ? raw.description : '';
  return {
    name,
    kind,
    label,
    description,
    roles: parseRoles(raw.roles, file),
    skills: parseSkillIds(raw.skills, file),
    allSkills: raw.allSkills === true
  };
}

export function skillProfilesDir(repoDir: string): string {
  return path.join(repoDir, 'skill-profiles');
}

export function loadSkillCatalog(repoDir: string): SkillCatalog {
  const dir = skillProfilesDir(repoDir);
  if (!fs.existsSync(dir)) {
    throw new Error(`Skill profiles directory not found: ${dir}`);
  }
  const profiles: SkillProfile[] = [];
  for (const name of fs.readdirSync(dir).sort()) {
    if (!name.endsWith('.json')) continue;
    const file = path.join(dir, name);
    let raw: unknown;
    try {
      raw = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      throw new Error(`Invalid JSON in skill profile ${file}: ${message}`);
    }
    profiles.push(parseProfile(raw, file));
  }
  const seen = new Set<string>();
  for (const profile of profiles) {
    if (seen.has(profile.name)) {
      throw new Error(`Duplicate skill profile name '${profile.name}'`);
    }
    seen.add(profile.name);
  }
  return { profiles };
}

export function listKitSkillIds(repoDir: string): string[] {
  const dir = path.join(repoDir, 'skills');
  if (!fs.existsSync(dir)) return [];
  const ids: string[] = [];
  for (const name of fs.readdirSync(dir).sort()) {
    const skillMd = path.join(dir, name, 'SKILL.md');
    if (fs.existsSync(skillMd)) ids.push(name);
  }
  return ids;
}

export function listSkillProfileNames(repoDir: string): string[] {
  const names = new Set<string>();
  for (const profile of loadSkillCatalog(repoDir).profiles) {
    names.add(profile.name);
    if (profile.label.toLowerCase() !== profile.name) names.add(profile.label);
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}

function findProfile(catalog: SkillCatalog, name: string): SkillProfile | undefined {
  const key = name.trim().toLowerCase();
  return catalog.profiles.find(
    (profile) => profile.name.toLowerCase() === key || profile.label.toLowerCase() === key
  );
}

function requireProfile(catalog: SkillCatalog, name: string): SkillProfile {
  const profile = findProfile(catalog, name);
  if (!profile) {
    const known = catalog.profiles.map((item) => item.name).join(', ');
    throw new Error(`Unknown skill profile '${name}'. Profiles: ${known}`);
  }
  return profile;
}

function packsOf(catalog: SkillCatalog): SkillProfile[] {
  return catalog.profiles.filter((profile) => profile.kind === 'pack');
}

export function readInstallState(homedir: string): InstallState | undefined {
  const file = skillProfileStampPath(homedir);
  if (!fs.existsSync(file)) return undefined;
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;
    if (!isRecord(raw) || typeof raw.base !== 'string') return undefined;
    const packs = Array.isArray(raw.packs) ? raw.packs.filter((name): name is string => typeof name === 'string') : [];
    return { base: raw.base, packs };
  } catch {
    return undefined;
  }
}

function readStampSkills(homedir: string): string[] {
  const file = skillProfileStampPath(homedir);
  if (!fs.existsSync(file)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;
    if (!isRecord(raw) || !Array.isArray(raw.skills)) return [];
    return raw.skills.filter((name): name is string => typeof name === 'string');
  } catch {
    return [];
  }
}

export function skillProfileStampPath(homedir: string): string {
  return path.join(homedir, SKILL_PROFILE_STAMP_REL);
}

export function hostSkillDirs(homedir: string): string[] {
  return HOST_SKILL_DIR_RELS.map((rel) => path.join(homedir, rel));
}

/** Host skill dirs, plus ~/.agents/skills when that directory is the install view and not the kit catalog. */
export function managedSkillDirs(homedir: string, repoDir: string): string[] {
  const dirs = hostSkillDirs(homedir);
  const agentsSkills = path.join(homedir, '.agents', 'skills');
  const repoSkills = path.join(repoDir, 'skills');
  if (!fs.existsSync(agentsSkills) || !fs.existsSync(repoSkills)) return dirs;
  let agentsReal = agentsSkills;
  let repoReal = repoSkills;
  try {
    agentsReal = fs.realpathSync(agentsSkills);
    repoReal = fs.realpathSync(repoSkills);
  } catch {
    return [...dirs, agentsSkills];
  }
  if (agentsReal === repoReal) return dirs;
  return [...dirs, agentsSkills];
}

function unique(ids: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

export function nextInstallState(
  catalog: SkillCatalog,
  current: InstallState | undefined,
  profileName: string
): InstallState {
  const requested = requireProfile(catalog, profileName);
  if (requested.kind === 'base') {
    return {
      base: requested.name,
      packs: requested.allSkills ? packsOf(catalog).map((pack) => pack.name) : []
    };
  }
  const baseName = current?.base ?? 'core';
  const base = requireProfile(catalog, baseName);
  const packs = new Set(current?.packs ?? []);
  packs.add(requested.name);
  if (base.allSkills) {
    for (const pack of packsOf(catalog)) packs.add(pack.name);
  }
  return { base: base.name, packs: [...packs].sort((a, b) => a.localeCompare(b)) };
}

export function viewFromState(
  catalog: SkillCatalog,
  state: InstallState,
  kitSkillIds: readonly string[]
): InstalledView {
  const base = requireProfile(catalog, state.base);
  const core = requireProfile(catalog, 'core');
  const enabled = base.allSkills
    ? packsOf(catalog)
    : packsOf(catalog).filter((pack) => state.packs.includes(pack.name));
  const roleIds = core.roles.map((role) => role.id);
  const packSkills = enabled.flatMap((pack) => pack.skills);
  const skills = base.allSkills ? unique([...roleIds, ...kitSkillIds]) : unique([...roleIds, ...packSkills]);
  const shown = new Set([...roleIds, ...packSkills]);
  const extraSkills = skills.filter((id) => !shown.has(id)).sort((a, b) => a.localeCompare(b));
  return {
    installed: true,
    base: base.name,
    roles: core.roles,
    packs: enabled.map((pack) => ({ name: pack.name, label: pack.label, skills: pack.skills })),
    extraSkills,
    skills
  };
}

export function formatInstalled(view: InstalledView): string {
  if (!view.installed) {
    return [
      'Installed: none',
      'The default install is the core profile.',
      '  wk skills core --install',
      'Packs: wk skills cloudflare --install',
      'Full set: wk skills full --install'
    ].join('\n');
  }
  const lines = [`Installed: ${view.base}`, ...view.roles.map((role) => role.label)];
  for (const pack of view.packs) {
    lines.push(pack.label);
    lines.push(...pack.skills);
  }
  lines.push(...view.extraSkills);
  return lines.join('\n');
}

export function planSkillProfile(repoDir: string, homedir: string, profile: string): InstalledView {
  const catalog = loadSkillCatalog(repoDir);
  const state = nextInstallState(catalog, readInstallState(homedir), profile);
  return viewFromState(catalog, state, listKitSkillIds(repoDir));
}

export function loadInstalledView(repoDir: string, homedir: string): InstalledView {
  const state = readInstallState(homedir);
  if (!state) {
    return { installed: false, base: '', roles: [], packs: [], extraSkills: [], skills: [] };
  }
  const catalog = loadSkillCatalog(repoDir);
  return viewFromState(catalog, state, listKitSkillIds(repoDir));
}

function skillDir(repoDir: string, id: string): string {
  return path.join(repoDir, 'skills', id);
}

function assertSkillsExist(repoDir: string, ids: readonly string[]): void {
  const missing = ids.filter((id) => !fs.existsSync(path.join(skillDir(repoDir, id), 'SKILL.md')));
  if (missing.length > 0) {
    throw new Error(`Skill profile references missing skills: ${missing.join(', ')}`);
  }
}

function isInside(parent: string, target: string): boolean {
  const rel = path.relative(parent, target);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

function isManagedLink(dest: string, repoSkills: string): boolean {
  if (!fs.lstatSync(dest).isSymbolicLink()) return false;
  const link = fs.readlinkSync(dest);
  const resolved = path.resolve(path.dirname(dest), link);
  return isInside(repoSkills, resolved);
}

function lstatOrUndefined(dest: string): fs.Stats | undefined {
  try {
    return fs.lstatSync(dest);
  } catch {
    return undefined;
  }
}

function linkSkill(repoDir: string, destDir: string, id: string): void {
  const src = skillDir(repoDir, id);
  const dest = path.join(destDir, id);
  fs.mkdirSync(destDir, { recursive: true });
  const existing = lstatOrUndefined(dest);
  if (existing) {
    if (existing.isSymbolicLink() && isManagedLink(dest, path.join(repoDir, 'skills'))) {
      const current = path.resolve(path.dirname(dest), fs.readlinkSync(dest));
      if (current === path.resolve(src)) return;
      fs.unlinkSync(dest);
    } else {
      console.error(`WARN: leaving existing skill in place: ${dest}`);
      return;
    }
  }
  fs.symlinkSync(src, dest);
}

function unlinkManaged(repoDir: string, destDir: string, id: string): void {
  const dest = path.join(destDir, id);
  if (!lstatOrUndefined(dest)?.isSymbolicLink()) return;
  if (!isManagedLink(dest, path.join(repoDir, 'skills'))) return;
  fs.unlinkSync(dest);
}

export interface InstallSkillProfileResult {
  view: InstalledView;
  dirs: string[];
}

export function installSkillProfile(opts: {
  repoDir: string;
  homedir: string;
  profile: string;
  dirs?: string[];
}): InstallSkillProfileResult {
  const view = planSkillProfile(opts.repoDir, opts.homedir, opts.profile);
  assertSkillsExist(opts.repoDir, view.skills);
  const dirs = opts.dirs ?? managedSkillDirs(opts.homedir, opts.repoDir);
  const previous = new Set(readStampSkills(opts.homedir));
  const next = new Set(view.skills);
  for (const dir of dirs) {
    for (const id of previous) {
      if (!next.has(id)) unlinkManaged(opts.repoDir, dir, id);
    }
    for (const id of view.skills) linkSkill(opts.repoDir, dir, id);
  }
  const stamp: SkillProfileStamp = { base: view.base, packs: view.packs.map((pack) => pack.name), skills: view.skills };
  const stampPath = skillProfileStampPath(opts.homedir);
  fs.mkdirSync(path.dirname(stampPath), { recursive: true });
  fs.writeFileSync(stampPath, `${JSON.stringify(stamp, null, 2)}\n`, 'utf8');
  return { view, dirs };
}

export function verifySkillProfiles(repoDir: string): SkillProfileVerifyResult {
  const errors: string[] = [];
  let catalog: SkillCatalog;
  try {
    catalog = loadSkillCatalog(repoDir);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, errors: [message] };
  }
  const core = catalog.profiles.find((profile) => profile.name === 'core');
  if (!core || core.kind !== 'base' || core.roles.length === 0) {
    errors.push('skill-profiles/core.json must be a base profile with roles');
  }
  const full = catalog.profiles.find((profile) => profile.name === 'full');
  if (!full || !full.allSkills) {
    errors.push('skill-profiles/full.json must set allSkills');
  }
  for (const profile of catalog.profiles) {
    const ids = [...profile.roles.map((role) => role.id), ...profile.skills];
    for (const id of ids) {
      const skillMd = path.join(repoDir, 'skills', id, 'SKILL.md');
      if (!fs.existsSync(skillMd)) {
        errors.push(`${profile.name} references missing skill ${id}`);
      }
    }
  }
  return { ok: errors.length === 0, errors };
}

export function printSkillProfileVerifyResult(result: SkillProfileVerifyResult): void {
  for (const error of result.errors) {
    console.error(`ERROR: ${error}`);
  }
  if (result.ok) {
    console.log('OK: skill profiles reference kit skills');
  }
}

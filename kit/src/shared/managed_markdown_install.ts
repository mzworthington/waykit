import fs from 'node:fs';
import path from 'node:path';

export interface ManagedMarkdownInstallResult {
  destDirs: string[];
  written: string[];
  removed: string[];
}

export interface ManagedMarkdownInstallOptions {
  srcDir: string;
  destDirs: string[];
  manifestName: string;
  /** Transform file body before write. Default: copy source bytes as utf8. */
  transform?: (fileName: string, body: string, destDir: string) => string;
}

interface ManagedManifest {
  files: string[];
}

/** List `*.md` stubs in a kit directory, skipping README. */
export function listManagedMarkdownFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.md') && name.toLowerCase() !== 'readme.md')
    .sort();
}

function readManifest(destDir: string, manifestName: string): ManagedManifest {
  const file = path.join(destDir, manifestName);
  if (!fs.existsSync(file)) return { files: [] };
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as { files?: unknown };
    const files = Array.isArray(raw.files)
      ? raw.files.filter((n): n is string => typeof n === 'string')
      : [];
    return { files };
  } catch {
    return { files: [] };
  }
}

function writeManifest(destDir: string, manifestName: string, files: string[]): void {
  fs.writeFileSync(
    path.join(destDir, manifestName),
    `${JSON.stringify({ files }, null, 2)}\n`,
    'utf8'
  );
}

/**
 * Copy kit-managed markdown stubs into user host dirs.
 * Refreshes only files tracked in the per-dest manifest; leaves custom files alone.
 */
export function installManagedMarkdownFiles(
  opts: ManagedMarkdownInstallOptions
): ManagedMarkdownInstallResult {
  const stubs = listManagedMarkdownFiles(opts.srcDir);
  const written: string[] = [];
  const removed: string[] = [];

  for (const destDir of opts.destDirs) {
    fs.mkdirSync(destDir, { recursive: true });
    const previous = new Set(readManifest(destDir, opts.manifestName).files);
    const next = new Set(stubs);

    for (const name of previous) {
      if (next.has(name)) continue;
      const stale = path.join(destDir, name);
      if (fs.existsSync(stale)) {
        fs.unlinkSync(stale);
        removed.push(stale);
      }
    }

    for (const name of stubs) {
      const from = path.join(opts.srcDir, name);
      const to = path.join(destDir, name);
      const raw = fs.readFileSync(from, 'utf8');
      const body = opts.transform ? opts.transform(name, raw, destDir) : raw;
      fs.writeFileSync(to, body.endsWith('\n') ? body : `${body}\n`, 'utf8');
      written.push(to);
    }

    writeManifest(destDir, opts.manifestName, stubs);
  }

  return { destDirs: opts.destDirs, written, removed };
}

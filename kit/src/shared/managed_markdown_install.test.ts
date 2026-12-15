import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  installManagedMarkdownFiles,
  listManagedMarkdownFiles
} from './managed_markdown_install.js';

const temps: string[] = [];

afterEach(() => {
  for (const dir of temps.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('managed_markdown_install', () => {
  it('lists markdown stubs and skips README', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-managed-list-'));
    temps.push(dir);
    fs.writeFileSync(path.join(dir, 'a.md'), '# a\n', 'utf8');
    fs.writeFileSync(path.join(dir, 'README.md'), '# readme\n', 'utf8');
    fs.writeFileSync(path.join(dir, 'b.txt'), 'x\n', 'utf8');
    assert.deepEqual(listManagedMarkdownFiles(dir), ['a.md']);
  });

  it('installs with an optional transform and refreshes the manifest', () => {
    const src = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-managed-src-'));
    const dest = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-managed-dest-'));
    temps.push(src, dest);
    fs.writeFileSync(path.join(src, 'one.md'), '---\nx: 1\n---\nbody\n', 'utf8');

    const result = installManagedMarkdownFiles({
      srcDir: src,
      destDirs: [dest],
      manifestName: '.managed.json',
      transform: (_name, body) => body.replace(/^---[\s\S]*?---\n/, '')
    });

    assert.equal(result.written.length, 1);
    assert.equal(fs.readFileSync(path.join(dest, 'one.md'), 'utf8'), 'body\n');
    assert.deepEqual(
      JSON.parse(fs.readFileSync(path.join(dest, '.managed.json'), 'utf8')),
      { files: ['one.md'] }
    );
  });
});

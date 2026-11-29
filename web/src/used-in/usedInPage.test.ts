import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const repoRoot = path.resolve(webRoot, '..');

describe('Used-in page', () => {
  it('places the suite facts on the Used-in doc and renders them in the static page', () => {
    const doc = fs.readFileSync(path.join(repoRoot, 'docs/used-in.md'), 'utf8');
    const page = fs.readFileSync(path.join(webRoot, 'src/pages/[...slug].astro'), 'utf8');
    expect(doc).toMatch(/```widget\nused-in-suite\n```/);
    expect(page).toMatch(/segment\.name === 'used-in-suite'/);
    expect(page).toMatch(/<UsedInSuite products=\{suiteProducts\} \/>/);
    expect(page).not.toMatch(/<UsedInSuite[^>]*client:/);
  });
});

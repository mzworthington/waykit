import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const template = fs.readFileSync(path.join(repoDir, 'templates/handover.md'), 'utf8');

describe('templates/handover.md', () => {
  it('ends with Goal after Pre-commit and Challenge recapping the user ask', () => {
    const pre = template.indexOf('## Pre-commit');
    const challenge = template.indexOf('## Challenge');
    const goal = template.indexOf('## Goal');
    assert.ok(pre >= 0, 'missing Pre-commit section');
    assert.ok(challenge > pre, 'Challenge must follow Pre-commit');
    assert.ok(goal > challenge, 'Goal must follow Challenge');
    assert.match(template.slice(challenge, goal), /challenge-before-ship/);
    assert.match(template.slice(challenge, goal), /agent-grill-me/);
    assert.match(template.slice(challenge, goal), /n\/a \(debug\)/);
    assert.match(template.slice(goal), /\*\*Asked\*\*/);
    assert.match(template.slice(goal), /\*\*Met by\*\*/);
  });

  it('requires challenge-before-ship on release DoD and keeps debug light', () => {
    assert.match(template, /\*\*release\*\*.*challenge-before-ship/is);
    assert.match(template, /\*\*debug\*\*.*n\/a \(debug\)/is);
  });
});

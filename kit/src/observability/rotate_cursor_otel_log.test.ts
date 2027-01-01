import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { rotateCursorOtelLog } from './rotate_cursor_otel_log.js';

describe('rotateCursorOtelLog', () => {
  it('rotates a large live log and caps older copies', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-otel-log-'));
    const logPath = path.join(dir, 'cursor_otel_hook.log');
    fs.writeFileSync(logPath, 'x'.repeat(64), 'utf8');
    fs.writeFileSync(`${logPath}.1`, 'old-1', 'utf8');
    fs.writeFileSync(`${logPath}.2`, 'old-2', 'utf8');
    fs.writeFileSync(`${logPath}.3`, 'drop-me', 'utf8');

    const result = rotateCursorOtelLog({
      logPath,
      maxBytes: 32,
      keep: 2
    });

    assert.equal(result.ok, true);
    assert.equal(result.rotated, true);
    assert.equal(fs.readFileSync(logPath, 'utf8'), '');
    assert.equal(fs.readFileSync(`${logPath}.1`, 'utf8'), 'x'.repeat(64));
    assert.equal(fs.readFileSync(`${logPath}.2`, 'utf8'), 'old-1');
    assert.equal(fs.existsSync(`${logPath}.3`), false);
  });

  it('keeps the live log writable after rotation', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-otel-log-open-'));
    const logPath = path.join(dir, 'cursor_otel_hook.log');
    fs.writeFileSync(logPath, 'x'.repeat(64), 'utf8');
    const fd = fs.openSync(logPath, 'a');
    try {
      const result = rotateCursorOtelLog({ logPath, maxBytes: 32, keep: 2 });
      assert.equal(result.ok, true);
      assert.equal(result.rotated, true);
      fs.writeSync(fd, 'next-event');
    } finally {
      fs.closeSync(fd);
    }
    assert.equal(fs.readFileSync(logPath, 'utf8'), 'next-event');
    assert.equal(fs.readFileSync(`${logPath}.1`, 'utf8'), 'x'.repeat(64));
  });

  it('leaves a small log alone', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-otel-log-small-'));
    const logPath = path.join(dir, 'cursor_otel_hook.log');
    fs.writeFileSync(logPath, 'tiny', 'utf8');
    const result = rotateCursorOtelLog({ logPath, maxBytes: 32, keep: 2 });
    assert.equal(result.ok, true);
    assert.equal(result.rotated, false);
    assert.equal(fs.readFileSync(logPath, 'utf8'), 'tiny');
  });

  it('falls back to the default log when the override is blank', () => {
    const homeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-otel-log-home-'));
    const logPath = path.join(homeDir, '.cursor', 'hooks', 'cursor_otel_hook.log');
    fs.mkdirSync(path.dirname(logPath), { recursive: true });
    fs.writeFileSync(logPath, 'x'.repeat(64), 'utf8');
    const result = rotateCursorOtelLog({
      homeDir,
      env: { WAYKIT_CURSOR_OTEL_LOG: '   ' },
      maxBytes: 32,
      keep: 2
    });
    assert.equal(result.ok, true);
    assert.equal(result.rotated, true);
    assert.equal(result.logPath, logPath);
    assert.equal(fs.readFileSync(logPath, 'utf8'), '');
    assert.equal(fs.readFileSync(`${logPath}.1`, 'utf8'), 'x'.repeat(64));
  });

  it('fails soft when rotation is misconfigured', () => {
    const result = rotateCursorOtelLog({
      logPath: path.join(os.tmpdir(), 'missing-dir-wk', 'cursor_otel_hook.log'),
      maxBytes: 0,
      keep: 2
    });
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /maxBytes/);
  });
});

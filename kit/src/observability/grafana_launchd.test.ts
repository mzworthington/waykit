import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  enableGrafanaCollectorAtLogin,
  installGrafanaLaunchAgent,
  writeGrafanaLaunchAgent
} from './grafana_launchd.js';

describe('writeGrafanaLaunchAgent', () => {
  it('writes a login LaunchAgent that keeps the grafana collect wrapper running without embedding secrets', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-launchd-'));
    const collectScript = path.join(home, '.config', 'waykit', 'grafana', 'collect.sh');
    const written = writeGrafanaLaunchAgent({
      homeDir: home,
      collectScript,
      pathEnv: '/opt/waykit/bin:/usr/bin'
    });

    const body = fs.readFileSync(written.plistPath, 'utf8');
    assert.equal(
      written.plistPath,
      path.join(home, 'Library', 'LaunchAgents', 'uk.co.mzworthington.waykit.otelcol.plist')
    );
    assert.match(body, /<key>RunAtLoad<\/key>\s*<true\/>/);
    assert.match(body, /<key>KeepAlive<\/key>\s*<true\/>/);
    assert.match(body, /<string>\/bin\/bash<\/string>/);
    assert.match(body, new RegExp(collectScript.replaceAll('/', '\\/')));
    assert.doesNotMatch(body, /Documents\/dev\/waykit|\/bin\/wk|glsa_|glc_|GRAFANA_CLOUD_API_TOKEN=/);
  });
});

describe('installGrafanaLaunchAgent', () => {
  it('loads the LaunchAgent into the user GUI domain so collect starts at login', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-launchd-install-'));
    const calls: string[][] = [];
    const written = writeGrafanaLaunchAgent({
      homeDir: home,
      collectScript: path.join(home, '.config', 'waykit', 'grafana', 'collect.sh'),
      pathEnv: '/opt/waykit/bin:/usr/bin'
    });

    const result = installGrafanaLaunchAgent({
      homeDir: home,
      uid: 501,
      plistPath: written.plistPath,
      runLaunchctl: (args) => {
        calls.push(args);
        return { status: 0 };
      }
    });

    assert.equal(result.ok, true);
    assert.deepEqual(calls, [
      ['bootout', 'gui/501/uk.co.mzworthington.waykit.otelcol'],
      ['bootstrap', 'gui/501', written.plistPath],
      ['enable', 'gui/501/uk.co.mzworthington.waykit.otelcol'],
      ['kickstart', '-k', 'gui/501/uk.co.mzworthington.waykit.otelcol']
    ]);
  });

  it('retries LaunchAgent bootstrap when the previous collector is still unloading', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-launchd-retry-'));
    const written = writeGrafanaLaunchAgent({
      homeDir: home,
      collectScript: path.join(home, '.config', 'waykit', 'grafana', 'collect.sh'),
      pathEnv: '/opt/waykit/bin:/usr/bin'
    });
    let bootstraps = 0;

    const result = installGrafanaLaunchAgent({
      homeDir: home,
      uid: 501,
      plistPath: written.plistPath,
      runLaunchctl: (args) => {
        if (args[0] === 'bootstrap') {
          bootstraps += 1;
          return { status: bootstraps === 1 ? 5 : 0 };
        }
        return { status: 0 };
      }
    });

    assert.equal(result.ok, true);
    assert.equal(bootstraps, 2);
  });
});

describe('enableGrafanaCollectorAtLogin', () => {
  it('writes and loads the LaunchAgent so the collector returns after reboot', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'waykit-launchd-enable-'));
    const calls: string[][] = [];
    const result = enableGrafanaCollectorAtLogin({
      homeDir: home,
      uid: 501,
      collectScript: path.join(home, '.config', 'waykit', 'grafana', 'collect.sh'),
      pathEnv: '/opt/waykit/bin:/usr/bin',
      platform: 'darwin',
      runLaunchctl: (args) => {
        calls.push(args);
        return { status: 0 };
      }
    });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(fs.existsSync(result.plistPath), true);
    assert.equal(calls[1]?.[0], 'bootstrap');
  });
});

import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import {
  buildGrafanaOtlpAuthHeader,
  probeGrafanaOtlp,
  resolveGrafanaOtlpConfig
} from './grafana_otlp_probe.js';

describe('resolveGrafanaOtlpConfig', () => {
  it('reads Grafana Cloud env names and never requires a committed token', () => {
    const config = resolveGrafanaOtlpConfig({
      GRAFANA_CLOUD_OTLP_ENDPOINT: 'https://otlp-gateway-prod-example.grafana.net/otlp',
      GRAFANA_CLOUD_INSTANCE_ID: '123456',
      GRAFANA_CLOUD_API_TOKEN: 'test-token-value'
    });
    assert.equal(config.ok, true);
    if (!config.ok) return;
    assert.equal(config.endpoint, 'https://otlp-gateway-prod-example.grafana.net/otlp');
    assert.equal(config.instanceId, '123456');
    assert.equal(config.token, 'test-token-value');
  });

  it('fails closed when the ingest token is missing', () => {
    const config = resolveGrafanaOtlpConfig({
      GRAFANA_CLOUD_OTLP_ENDPOINT: 'https://otlp-gateway-prod-example.grafana.net/otlp',
      GRAFANA_CLOUD_INSTANCE_ID: '123456'
    });
    assert.equal(config.ok, false);
    if (config.ok) return;
    assert.match(config.reason, /GRAFANA_CLOUD_API_TOKEN/);
    assert.doesNotMatch(config.reason, /test-token/);
  });
});

describe('buildGrafanaOtlpAuthHeader', () => {
  it('encodes instance id and token as Basic auth without a trailing newline', () => {
    const header = buildGrafanaOtlpAuthHeader('123456', 'secret-token');
    assert.match(header, /^Basic [A-Za-z0-9+/=]+$/);
    assert.doesNotMatch(header, /\n/);
    const decoded = Buffer.from(header.slice('Basic '.length), 'base64').toString('utf8');
    assert.equal(decoded, '123456:secret-token');
  });
});

describe('probeGrafanaOtlp', () => {
  it('posts a protobuf trace to /v1/traces and reports success', async () => {
    const seen: { auth?: string; contentType?: string; path?: string; bytes: number } = {
      bytes: 0
    };
    const server = http.createServer((req, res) => {
      seen.auth = req.headers.authorization;
      seen.contentType = req.headers['content-type'];
      seen.path = req.url;
      const chunks: Buffer[] = [];
      req.on('data', (chunk) => chunks.push(chunk as Buffer));
      req.on('end', () => {
        seen.bytes = Buffer.concat(chunks).length;
        res.statusCode = 200;
        res.end();
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    try {
      const result = await probeGrafanaOtlp({
        GRAFANA_CLOUD_OTLP_ENDPOINT: `http://127.0.0.1:${address.port}/otlp`,
        GRAFANA_CLOUD_INSTANCE_ID: '123456',
        GRAFANA_CLOUD_API_TOKEN: 'secret-token'
      });
      assert.equal(result.ok, true);
      assert.equal(seen.path, '/otlp/v1/traces');
      assert.equal(seen.contentType, 'application/x-protobuf');
      assert.equal(seen.auth, buildGrafanaOtlpAuthHeader('123456', 'secret-token'));
      assert.ok(seen.bytes > 0);
      assert.doesNotMatch(result.message, /secret-token/);
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });

  it('makes a wrong ingest token visible without printing the secret', async () => {
    const server = http.createServer((_req, res) => {
      res.statusCode = 401;
      res.end('unauthorized');
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    try {
      const result = await probeGrafanaOtlp({
        GRAFANA_CLOUD_OTLP_ENDPOINT: `http://127.0.0.1:${address.port}/otlp`,
        GRAFANA_CLOUD_INSTANCE_ID: '123456',
        GRAFANA_CLOUD_API_TOKEN: 'wrong-token'
      });
      assert.equal(result.ok, false);
      assert.match(result.message, /401/);
      assert.doesNotMatch(result.message, /wrong-token/);
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });
});

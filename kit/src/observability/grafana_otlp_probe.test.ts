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

  it('does not treat the desktop collector endpoint as Grafana Cloud ingest', () => {
    const config = resolveGrafanaOtlpConfig({
      OTEL_EXPORTER_OTLP_ENDPOINT: 'http://localhost:4318',
      GRAFANA_CLOUD_INSTANCE_ID: '123456',
      GRAFANA_CLOUD_API_TOKEN: 'test-token-value'
    });
    assert.equal(config.ok, false);
    if (config.ok) return;
    assert.match(config.reason, /GRAFANA_CLOUD_OTLP_ENDPOINT/);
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
    const seen: { auth?: string; contentType?: string; path?: string; body: Buffer } = {
      body: Buffer.alloc(0)
    };
    const server = http.createServer((req, res) => {
      seen.auth = req.headers.authorization;
      seen.contentType = req.headers['content-type'];
      seen.path = req.url;
      const chunks: Buffer[] = [];
      req.on('data', (chunk) => chunks.push(chunk as Buffer));
      req.on('end', () => {
        seen.body = Buffer.concat(chunks);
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
      assert.ok(seen.body.length > 0);
      assert.equal(readProbeSpanName(seen.body), 'waykit.otel.probe');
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

function readProbeSpanName(payload: Buffer): string {
  const request = lengthDelimitedFields(payload);
  const resourceSpans = lengthDelimitedFields(requireField(request, 1));
  const scopeSpans = lengthDelimitedFields(requireField(resourceSpans, 2));
  const span = lengthDelimitedFields(requireField(scopeSpans, 2));
  return requireField(span, 5).toString('utf8');
}

function requireField(fields: Map<number, Buffer>, field: number): Buffer {
  const value = fields.get(field);
  assert.ok(value, `missing protobuf field ${field}`);
  return value;
}

function lengthDelimitedFields(buf: Buffer): Map<number, Buffer> {
  const fields = new Map<number, Buffer>();
  let offset = 0;
  while (offset < buf.length) {
    const tag = readVarint(buf, offset);
    offset = tag.next;
    const field = tag.value >>> 3;
    const wire = tag.value & 7;
    if (wire === 2) {
      const len = readVarint(buf, offset);
      offset = len.next;
      fields.set(field, buf.subarray(offset, offset + len.value));
      offset += len.value;
      continue;
    }
    if (wire === 1) {
      offset += 8;
      continue;
    }
    if (wire === 0) {
      offset = readVarint(buf, offset).next;
      continue;
    }
    throw new Error(`unsupported protobuf wire type ${wire}`);
  }
  return fields;
}

function readVarint(buf: Buffer, offset: number): { value: number; next: number } {
  let value = 0;
  let shift = 0;
  let cursor = offset;
  while (cursor < buf.length) {
    const byte = buf[cursor] ?? 0;
    cursor += 1;
    value |= (byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return { value, next: cursor };
    shift += 7;
  }
  throw new Error('truncated protobuf varint');
}

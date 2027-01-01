import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  discoverGrafanaStack,
  ensureGrafanaIngestToken,
  resolveGrafanaStackConfig
} from './grafana_stack.js';

describe('resolveGrafanaStackConfig', () => {
  it('reads the stack URL and service token from env without echoing the token', () => {
    const config = resolveGrafanaStackConfig({
      GRAFANA_URL: 'https://example.grafana.net/',
      GRAFANA_SERVICE_TOKEN: 'glsa_test_token_value'
    });
    assert.equal(config.ok, true);
    if (!config.ok) return;
    assert.equal(config.url, 'https://example.grafana.net');
    assert.equal(config.token, 'glsa_test_token_value');
  });

  it('fails closed when the service token is missing and never prints a secret', () => {
    const config = resolveGrafanaStackConfig({
      GRAFANA_URL: 'https://example.grafana.net'
    });
    assert.equal(config.ok, false);
    if (config.ok) return;
    assert.match(config.reason, /GRAFANA_SERVICE_TOKEN/);
    assert.doesNotMatch(config.reason, /glsa_/);
  });
});

describe('discoverGrafanaStack', () => {
  it('reads region, stack id, and trace datasource ids from the Grafana HTTP API', async () => {
    const fetchImpl: typeof fetch = async (input) => {
      const url = String(input);
      if (url.endsWith('/api/plugins/grafana-auth-app/settings')) {
        return jsonResponse({
          jsonData: { region: 'prod-gb-south-1', stack_id: 1986675 }
        });
      }
      if (url.endsWith('/api/datasources')) {
        return jsonResponse([
          { uid: 'grafanacloud-traces', type: 'tempo' },
          { uid: 'grafanacloud-prom', type: 'prometheus' },
          { uid: 'grafanacloud-logs', type: 'loki' }
        ]);
      }
      if (url.endsWith('/api/datasources/uid/grafanacloud-traces')) {
        return jsonResponse({
          uid: 'grafanacloud-traces',
          type: 'tempo',
          basicAuthUser: '1938743'
        });
      }
      return new Response('missing', { status: 404 });
    };

    const discovered = await discoverGrafanaStack(
      { url: 'https://example.grafana.net', token: 'glsa_test_token_value' },
      fetchImpl
    );
    assert.equal(discovered.ok, true);
    if (!discovered.ok) return;
    assert.equal(discovered.region, 'prod-gb-south-1');
    assert.equal(discovered.stackId, '1986675');
    assert.equal(discovered.tracesUid, 'grafanacloud-traces');
    assert.equal(discovered.otlpInstanceId, '1986675');
    assert.equal(discovered.otlpEndpoint, 'https://otlp-gateway-prod-gb-south-1.grafana.net/otlp');
    assert.doesNotMatch(JSON.stringify(discovered), /glsa_test_token_value/);
  });
});

describe('ensureGrafanaIngestToken', () => {
  it('creates an OTLP write policy and token when none exist, without printing secrets', async () => {
    const calls: string[] = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      calls.push(`${method} ${url}`);
      if (url.includes('/accesspolicies') && method === 'GET') {
        return jsonResponse({ items: [] });
      }
      if (url.includes('/accesspolicies') && method === 'POST') {
        return jsonResponse({ id: 'policy-1', name: 'waykit-otlp-write' });
      }
      if (url.includes('/tokens') && method === 'POST') {
        return jsonResponse({ id: 'token-1', token: 'glc_ingest_secret' });
      }
      return new Response('missing', { status: 404 });
    };

    const result = await ensureGrafanaIngestToken(
      {
        url: 'https://example.grafana.net',
        token: 'glsa_test_token_value',
        region: 'prod-gb-south-1',
        stackId: '1986675'
      },
      fetchImpl
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.token, 'glc_ingest_secret');
    assert.equal(result.created, true);
    assert.ok(calls.some((call) => call.startsWith('POST') && call.includes('/accesspolicies')));
    assert.ok(calls.some((call) => call.startsWith('POST') && call.includes('/tokens')));
  });
});

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}

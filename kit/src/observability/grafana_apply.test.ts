import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { applyGrafanaObservability } from './grafana_apply.js';

describe('applyGrafanaObservability', () => {
  it('discovers the stack, creates ingest credentials, and applies dashboards without echoing secrets', async () => {
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (url.endsWith('/api/plugins/grafana-auth-app/settings')) {
        return jsonResponse({ jsonData: { region: 'prod-gb-south-1', stack_id: 1986675 } });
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
      if (url.includes('/accesspolicies') && method === 'GET') {
        return jsonResponse({ items: [] });
      }
      if (url.includes('/accesspolicies') && method === 'POST') {
        return jsonResponse({ id: 'policy-1' });
      }
      if (url.includes('/tokens') && method === 'POST') {
        return jsonResponse({ token: 'glc_ingest_secret' });
      }
      if (url.endsWith('/api/folders/waykit-agents')) {
        return new Response('missing', { status: 404 });
      }
      if (url.endsWith('/api/folders') && method === 'POST') {
        return jsonResponse({ uid: 'waykit-agents' });
      }
      if (url.endsWith('/api/dashboards/db') && method === 'POST') {
        return jsonResponse({ status: 'success' });
      }
      return new Response('missing', { status: 404 });
    };

    const result = await applyGrafanaObservability(
      {
        GRAFANA_URL: 'https://example.grafana.net',
        GRAFANA_SERVICE_TOKEN: 'glsa_test_token_value'
      },
      fetchImpl
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.otlpEndpoint, 'https://otlp-gateway-prod-gb-south-1.grafana.net/otlp');
    assert.equal(result.otlpInstanceId, '1986675');
    assert.equal(result.ingestToken, 'glc_ingest_secret');
    assert.equal(result.dashboardsApplied, 4);
    assert.match(result.collectorYaml, /4318/);
    assert.doesNotMatch(result.message, /glsa_test_token_value|glc_ingest_secret/);
  });
});

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}

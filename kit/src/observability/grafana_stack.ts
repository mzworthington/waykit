export interface GrafanaStackConfig {
  ok: true;
  url: string;
  token: string;
}

export interface GrafanaStackConfigError {
  ok: false;
  reason: string;
}

export function resolveGrafanaStackConfig(
  env: NodeJS.ProcessEnv
): GrafanaStackConfig | GrafanaStackConfigError {
  const url = (env.GRAFANA_URL ?? '').trim().replace(/\/$/, '');
  const token = (env.GRAFANA_SERVICE_TOKEN ?? '').trim();
  if (!url) {
    return { ok: false, reason: 'Missing GRAFANA_URL.' };
  }
  if (!token) {
    return { ok: false, reason: 'Missing GRAFANA_SERVICE_TOKEN.' };
  }
  return { ok: true, url, token };
}

export interface GrafanaDiscovery {
  ok: true;
  region: string;
  stackId: string;
  tracesUid: string;
  metricsUid: string;
  logsUid: string;
  otlpInstanceId: string;
  otlpEndpoint: string;
}

export interface GrafanaDiscoveryError {
  ok: false;
  reason: string;
}

interface GrafanaAuthPluginSettings {
  jsonData?: {
    region?: string;
    stack_id?: string | number;
  };
}

interface GrafanaDatasource {
  uid?: string;
  type?: string;
  basicAuthUser?: string;
}

export async function discoverGrafanaStack(
  config: { url: string; token: string },
  fetchImpl: typeof fetch = fetch
): Promise<GrafanaDiscovery | GrafanaDiscoveryError> {
  const settings = await grafanaJson<GrafanaAuthPluginSettings>(
    config,
    '/api/plugins/grafana-auth-app/settings',
    fetchImpl
  );
  if (!settings.ok) return settings;
  const region = settings.body.jsonData?.region?.trim() ?? '';
  const stackId = String(settings.body.jsonData?.stack_id ?? '').trim();
  if (!region || !stackId) {
    return { ok: false, reason: 'Grafana Cloud plugin settings are missing region or stack id.' };
  }

  const datasources = await grafanaJson<GrafanaDatasource[]>(config, '/api/datasources', fetchImpl);
  if (!datasources.ok) return datasources;
  const traces = datasources.body.find((item) => item.type === 'tempo');
  const metrics = datasources.body.find((item) => item.type === 'prometheus' && item.uid?.includes('prom'));
  const logs = datasources.body.find((item) => item.type === 'loki' && item.uid?.includes('logs'));
  const tracesUid = traces?.uid?.trim() ?? '';
  if (!tracesUid) {
    return { ok: false, reason: 'Grafana Cloud traces datasource is missing an instance id.' };
  }

  return {
    ok: true,
    region,
    stackId,
    tracesUid,
    metricsUid: metrics?.uid?.trim() || 'grafanacloud-prom',
    logsUid: logs?.uid?.trim() || 'grafanacloud-logs',
    otlpInstanceId: stackId,
    otlpEndpoint: `https://otlp-gateway-${region}.grafana.net/otlp`
  };
}

const INGEST_POLICY_NAME = 'waykit-otlp-write';
const INGEST_TOKEN_NAME = 'waykit-otlp-write-token';

interface AccessPolicyList {
  items?: Array<{ id?: string; name?: string }>;
}

interface AccessPolicyCreated {
  id?: string;
}

interface AccessPolicyTokenCreated {
  token?: string;
}

export async function ensureGrafanaIngestToken(
  input: {
    url: string;
    token: string;
    region: string;
    stackId: string;
    existingToken?: string;
  },
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: true; token: string; created: boolean } | GrafanaDiscoveryError> {
  const existing = input.existingToken?.trim() ?? '';
  if (existing) {
    return { ok: true, token: existing, created: false };
  }

  const config = { url: input.url, token: input.token };
  const region = encodeURIComponent(input.region);
  const listed = await grafanaJson<AccessPolicyList>(
    config,
    `/api/plugin-proxy/grafana-auth-app/auth/v1/accesspolicies?region=${region}`,
    fetchImpl
  );
  if (!listed.ok) return listed;

  let policyId = listed.body.items?.find((item) => item.name === INGEST_POLICY_NAME)?.id ?? '';
  if (!policyId) {
    const created = await grafanaJson<AccessPolicyCreated>(
      config,
      `/api/plugin-proxy/grafana-auth-app/auth/v1/accesspolicies?region=${region}`,
      fetchImpl,
      {
        method: 'POST',
        body: JSON.stringify({
          name: INGEST_POLICY_NAME,
          displayName: 'Waykit OTLP write',
          scopes: ['set:otel-data-write'],
          realms: [{ type: 'stack', identifier: input.stackId }]
        })
      }
    );
    if (!created.ok) return created;
    policyId = created.body.id?.trim() ?? '';
  }
  if (!policyId) {
    return { ok: false, reason: 'Grafana Cloud did not return an access policy id.' };
  }

  const tokenCreated = await grafanaJson<AccessPolicyTokenCreated>(
    config,
    `/api/plugin-proxy/grafana-auth-app/auth/v1/tokens?region=${region}`,
    fetchImpl,
    {
      method: 'POST',
      body: JSON.stringify({
        accessPolicyId: policyId,
        name: INGEST_TOKEN_NAME,
        displayName: 'Waykit OTLP write token'
      })
    }
  );
  if (!tokenCreated.ok) return tokenCreated;
  const ingestToken = tokenCreated.body.token?.trim() ?? '';
  if (!ingestToken) {
    return { ok: false, reason: 'Grafana Cloud did not return an ingest token.' };
  }
  return { ok: true, token: ingestToken, created: true };
}

export async function grafanaJson<T>(
  config: { url: string; token: string },
  path: string,
  fetchImpl: typeof fetch,
  init: RequestInit = {}
): Promise<{ ok: true; body: T } | GrafanaDiscoveryError> {
  let response: Response;
  try {
    response = await fetchImpl(`${config.url}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${config.token}`,
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers
      }
    });
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : 'network error';
    return { ok: false, reason: `Grafana request failed: ${reason}` };
  }
  if (!response.ok) {
    return { ok: false, reason: `Grafana ${path} failed with HTTP ${response.status}.` };
  }
  const body = (await response.json()) as T;
  return { ok: true, body };
}

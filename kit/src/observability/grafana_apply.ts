import { applyAgentDashboards } from './grafana_dashboards.js';
import { loadGrafanaCollectorConfig } from './grafana_collector.js';
import {
  discoverGrafanaStack,
  ensureGrafanaIngestToken,
  resolveGrafanaStackConfig
} from './grafana_stack.js';

export interface GrafanaApplySuccess {
  ok: true;
  message: string;
  otlpEndpoint: string;
  otlpInstanceId: string;
  ingestToken: string;
  dashboardsApplied: number;
  collectorYaml: string;
}

export interface GrafanaApplyFailure {
  ok: false;
  reason: string;
}

export async function applyGrafanaObservability(
  env: NodeJS.ProcessEnv,
  fetchImpl: typeof fetch = fetch
): Promise<GrafanaApplySuccess | GrafanaApplyFailure> {
  const config = resolveGrafanaStackConfig(env);
  if (!config.ok) return config;

  const discovered = await discoverGrafanaStack(config, fetchImpl);
  if (!discovered.ok) return discovered;

  const ingest = await ensureGrafanaIngestToken(
    {
      url: config.url,
      token: config.token,
      region: discovered.region,
      stackId: discovered.stackId,
      existingToken: env.GRAFANA_CLOUD_API_TOKEN
    },
    fetchImpl
  );
  if (!ingest.ok) return ingest;

  const dashboards = await applyAgentDashboards(config, fetchImpl);
  if (!dashboards.ok) return dashboards;

  const collectorYaml = loadGrafanaCollectorConfig();

  return {
    ok: true,
    message: `Applied Grafana observability for stack ${discovered.stackId}: ${dashboards.applied} dashboards, ingest token ${ingest.created ? 'created' : 'reused'}.`,
    otlpEndpoint: discovered.otlpEndpoint,
    otlpInstanceId: discovered.otlpInstanceId,
    ingestToken: ingest.token,
    dashboardsApplied: dashboards.applied,
    collectorYaml
  };
}

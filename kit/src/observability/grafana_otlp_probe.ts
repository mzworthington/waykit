import { randomBytes } from 'node:crypto';

export interface GrafanaOtlpConfig {
  ok: true;
  endpoint: string;
  instanceId: string;
  token: string;
}

export interface GrafanaOtlpConfigError {
  ok: false;
  reason: string;
}

export interface GrafanaOtlpProbeResult {
  ok: boolean;
  message: string;
}

const ENDPOINT_KEYS = ['GRAFANA_CLOUD_OTLP_ENDPOINT', 'OTEL_EXPORTER_OTLP_ENDPOINT'] as const;

export function resolveGrafanaOtlpConfig(
  env: NodeJS.ProcessEnv
): GrafanaOtlpConfig | GrafanaOtlpConfigError {
  const endpoint = firstEnv(env, ENDPOINT_KEYS);
  const instanceId = env.GRAFANA_CLOUD_INSTANCE_ID?.trim() ?? '';
  const token = env.GRAFANA_CLOUD_API_TOKEN?.trim() ?? '';
  if (!endpoint) {
    return {
      ok: false,
      reason: 'Missing GRAFANA_CLOUD_OTLP_ENDPOINT (or OTEL_EXPORTER_OTLP_ENDPOINT).'
    };
  }
  if (!instanceId) {
    return { ok: false, reason: 'Missing GRAFANA_CLOUD_INSTANCE_ID.' };
  }
  if (!token) {
    return { ok: false, reason: 'Missing GRAFANA_CLOUD_API_TOKEN.' };
  }
  return { ok: true, endpoint: endpoint.replace(/\/$/, ''), instanceId, token };
}

export function buildGrafanaOtlpAuthHeader(instanceId: string, token: string): string {
  const encoded = Buffer.from(`${instanceId}:${token}`, 'utf8').toString('base64');
  return `Basic ${encoded}`;
}

export async function probeGrafanaOtlp(
  env: NodeJS.ProcessEnv,
  fetchImpl: typeof fetch = fetch
): Promise<GrafanaOtlpProbeResult> {
  const config = resolveGrafanaOtlpConfig(env);
  if (!config.ok) {
    return { ok: false, message: config.reason };
  }

  const url = tracesUrl(config.endpoint);
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: {
        Authorization: buildGrafanaOtlpAuthHeader(config.instanceId, config.token),
        'Content-Type': 'application/x-protobuf'
      },
      body: new Uint8Array(encodeProbeTrace())
    });
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : 'network error';
    return { ok: false, message: `OTLP probe failed to reach ${safeHost(url)}: ${reason}` };
  }

  if (!response.ok) {
    return {
      ok: false,
      message: `OTLP probe to ${safeHost(url)} failed with HTTP ${response.status}. Check the ingest token in env; do not paste it into git or Linear.`
    };
  }

  return {
    ok: true,
    message: `OTLP probe accepted by ${safeHost(url)}. Open Grafana Explore and look for span waykit.otel.probe.`
  };
}

function firstEnv(env: NodeJS.ProcessEnv, keys: readonly string[]): string {
  for (const key of keys) {
    const value = env[key]?.trim();
    if (value) return value;
  }
  return '';
}

function tracesUrl(endpoint: string): string {
  if (endpoint.endsWith('/v1/traces')) return endpoint;
  return `${endpoint}/v1/traces`;
}

function safeHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return 'otlp-endpoint';
  }
}

function encodeProbeTrace(): Buffer {
  const now = BigInt(Date.now()) * 1_000_000n;
  const traceId = randomId(16);
  const spanId = randomId(8);
  const span = Buffer.concat([
    lenDelim(1, traceId),
    lenDelim(2, spanId),
    lenDelim(5, Buffer.from('waykit.otel.probe', 'utf8')),
    fixed64(7, now),
    fixed64(8, now + 1_000_000n)
  ]);
  const scopeSpans = lenDelim(2, span);
  const resourceAttr = Buffer.concat([
    lenDelim(1, Buffer.from('service.name', 'utf8')),
    lenDelim(2, lenDelim(1, Buffer.from('waykit-otel-probe', 'utf8')))
  ]);
  const resource = lenDelim(1, resourceAttr);
  const resourceSpans = Buffer.concat([lenDelim(1, resource), scopeSpans]);
  return lenDelim(1, resourceSpans);
}

function randomId(size: number): Buffer {
  const bytes = randomBytes(size);
  if (bytes.every((value) => value === 0)) bytes[0] = 1;
  return bytes;
}

function encodeVarint(value: number): Buffer {
  const bytes: number[] = [];
  let remaining = value >>> 0;
  while (remaining > 127) {
    bytes.push((remaining & 0x7f) | 0x80);
    remaining >>>= 7;
  }
  bytes.push(remaining);
  return Buffer.from(bytes);
}

function tag(field: number, wire: number): Buffer {
  return encodeVarint((field << 3) | wire);
}

function lenDelim(field: number, payload: Buffer): Buffer {
  return Buffer.concat([tag(field, 2), encodeVarint(payload.length), payload]);
}

function fixed64(field: number, value: bigint): Buffer {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64LE(value);
  return Buffer.concat([tag(field, 1), buf]);
}

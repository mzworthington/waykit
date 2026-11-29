export type WrittenFact = {
  id: 'align' | 'tickets' | 'gate';
  text: string;
};

export type ProductSuite = {
  name: string;
  repo: string;
  monitored: boolean;
  gapText: string | null;
  facts: WrittenFact[];
};

const PRODUCTS = [
  { name: 'ArchLens', repo: 'mzworthington/archlens' },
  { name: 'SteerCo', repo: 'mzworthington/steerco' }
] as const;

const PRODUCT_GAP = 'Build monitor has no status';
const FACT_GAP = 'no status';

const ALIGN_KEYS = ['last_align_at', 'lastAlignAt'] as const;
const TICKET_KEYS = ['open_quality_loop_tickets', 'openQualityLoopTickets'] as const;
const GATE_KEYS = ['advice_lens_gate', 'adviceLensGate'] as const;

export function projectSuiteFacts(snapshot: unknown): ProductSuite[] {
  return PRODUCTS.map((product) => projectProduct(product, recordsFor(snapshot, product.repo)));
}

function projectProduct(
  product: { name: string; repo: string },
  records: Record<string, unknown>[]
): ProductSuite {
  if (records.length === 0) {
    return {
      name: product.name,
      repo: product.repo,
      monitored: false,
      gapText: PRODUCT_GAP,
      facts: []
    };
  }
  return {
    name: product.name,
    repo: product.repo,
    monitored: true,
    gapText: null,
    facts: [
      { id: 'align', text: `Last align: ${alignText(records)}` },
      { id: 'tickets', text: `Open quality-loop tickets: ${ticketText(records)}` },
      { id: 'gate', text: `AdviceLens gate: ${gateText(records)}` }
    ]
  };
}

function recordsFor(snapshot: unknown, repo: string): Record<string, unknown>[] {
  if (!isRecord(snapshot)) return [];
  const records: Record<string, unknown>[] = [];
  if (snapshot.repo === repo) records.push(snapshot);
  collect(snapshot.builds, repo, records);
  collect(snapshot.repos, repo, records);
  return records;
}

function collect(value: unknown, repo: string, records: Record<string, unknown>[]): void {
  if (!Array.isArray(value)) return;
  for (const item of value) {
    if (isRecord(item) && item.repo === repo) records.push(item);
  }
}

function alignText(records: Record<string, unknown>[]): string {
  let latest: number | null = null;
  for (const record of records) {
    for (const source of sources(record)) {
      for (const key of ALIGN_KEYS) {
        const at = readTimestamp(source[key]);
        if (at !== null && (latest === null || at > latest)) latest = at;
      }
    }
    for (const item of workflowItems(record)) {
      if (!/\balign\b/i.test(item.name)) continue;
      const at = readTimestamp(item.completedAt);
      if (at !== null && (latest === null || at > latest)) latest = at;
    }
  }
  return latest === null ? FACT_GAP : formatUtcDate(latest);
}

function ticketText(records: Record<string, unknown>[]): string {
  for (const record of records) {
    for (const source of sources(record)) {
      for (const key of TICKET_KEYS) {
        if (!(key in source)) continue;
        const count = readCount(source[key]);
        if (count !== null) return String(count);
      }
    }
  }
  return FACT_GAP;
}

function gateText(records: Record<string, unknown>[]): string {
  for (const record of records) {
    for (const source of sources(record)) {
      for (const key of GATE_KEYS) {
        if (!(key in source)) continue;
        const gate = readGate(source[key]);
        if (gate) return gate;
      }
    }
  }
  const workflows = workflowNames(records);
  if (workflows.some((name) => /advice\s*lens\s*gate/i.test(name))) return 'on';
  if (workflows.length > 0) return 'off';
  return FACT_GAP;
}

function sources(record: Record<string, unknown>): Record<string, unknown>[] {
  const kit = record.kit;
  return isRecord(kit) ? [record, kit] : [record];
}

function workflowNames(records: Record<string, unknown>[]): string[] {
  const names: string[] = [];
  for (const record of records) {
    if (typeof record.workflow === 'string' && record.workflow.trim()) {
      names.push(record.workflow);
    }
    if (!Array.isArray(record.workflows)) continue;
    for (const item of record.workflows) {
      if (typeof item === 'string' && item.trim()) names.push(item);
      else if (isRecord(item) && typeof item.workflow === 'string' && item.workflow.trim()) {
        names.push(item.workflow);
      }
    }
  }
  return names;
}

function workflowItems(record: Record<string, unknown>): Array<{ name: string; completedAt: unknown }> {
  const items: Array<{ name: string; completedAt: unknown }> = [];
  if (typeof record.workflow === 'string') {
    items.push({ name: record.workflow, completedAt: record.completed_at ?? record.updated_at });
  }
  if (!Array.isArray(record.workflows)) return items;
  for (const item of record.workflows) {
    if (typeof item === 'string') {
      items.push({ name: item, completedAt: null });
      continue;
    }
    if (!isRecord(item) || typeof item.workflow !== 'string') continue;
    items.push({ name: item.workflow, completedAt: item.completed_at ?? item.updated_at });
  }
  return items;
}

function readCount(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) return null;
  return value;
}

function readGate(value: unknown): 'on' | 'off' | null {
  if (value === true) return 'on';
  if (value === false) return 'off';
  if (typeof value !== 'string') return null;
  const text = value.trim().toLowerCase();
  if (text === 'on' || text === 'true') return 'on';
  if (text === 'off' || text === 'false') return 'off';
  return null;
}

function readTimestamp(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const ms = value > 1e12 ? value : value * 1000;
    return Number.isNaN(new Date(ms).getTime()) ? null : ms;
  }
  if (typeof value !== 'string' || !value.trim()) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

function formatUtcDate(ms: number): string {
  const date = new Date(ms);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

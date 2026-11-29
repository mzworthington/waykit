import { projectSuiteFacts, type ProductSuite } from './suiteFacts';

export const MONITOR_STATUS_URL = 'https://monitor.mzworthington.co.uk/api/status';

export type StatusFetch = (input: string, init?: RequestInit) => Promise<Response>;

export async function readSuiteFacts(fetchImpl: StatusFetch = fetch): Promise<ProductSuite[]> {
  try {
    const response = await fetchImpl(MONITOR_STATUS_URL, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) return projectSuiteFacts(null);
    return projectSuiteFacts(await response.json());
  } catch {
    return projectSuiteFacts(null);
  }
}

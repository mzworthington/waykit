import { describe, expect, it } from 'vitest';
import { MONITOR_STATUS_URL, readSuiteFacts } from './readSuiteFacts';

describe('readSuiteFacts', () => {
  it('reads the build monitor snapshot and does not call GitHub Actions', async () => {
    const urls: string[] = [];
    const products = await readSuiteFacts(async (input) => {
      urls.push(String(input));
      return new Response(
        JSON.stringify({
          builds: [
            {
              repo: 'mzworthington/archlens',
              workflow: 'AdviceLens gate',
              status: 'PASS',
              last_align_at: '2026-11-02T15:04:00Z',
              open_quality_loop_tickets: 3
            },
            {
              repo: 'mzworthington/steerco',
              workflow: 'CI & Deployment',
              status: 'PASS',
              last_align_at: 1760750000,
              open_quality_loop_tickets: 1,
              advice_lens_gate: 'off'
            }
          ]
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    });

    expect(urls).toEqual([MONITOR_STATUS_URL]);
    expect(urls.join(' ')).not.toMatch(/github/);
    expect(products[0]?.facts.map((fact) => fact.text)).toEqual([
      'Last align: 2026-11-02',
      'Open quality-loop tickets: 3',
      'AdviceLens gate: on'
    ]);
    expect(products[1]?.facts.find((fact) => fact.id === 'tickets')?.text).toBe(
      'Open quality-loop tickets: 1'
    );
    expect(products[1]?.facts.find((fact) => fact.id === 'gate')?.text).toBe('AdviceLens gate: off');
  });

  it('shows the gap for both products when the monitor has no snapshot', async () => {
    const down = await readSuiteFacts(async () => new Response('nope', { status: 503 }));
    const thrown = await readSuiteFacts(async () => {
      throw new Error('offline');
    });

    for (const products of [down, thrown]) {
      expect(products.map((product) => product.gapText)).toEqual([
        'Build monitor has no status',
        'Build monitor has no status'
      ]);
      const text = products.flatMap((product) => product.facts.map((fact) => fact.text)).join('\n');
      expect(text).not.toMatch(/Open quality-loop tickets: 0/);
      expect(text).not.toMatch(/AdviceLens gate: off/);
    }
  });
});

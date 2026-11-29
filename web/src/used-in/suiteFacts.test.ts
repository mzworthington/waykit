import { describe, expect, it } from 'vitest';
import { projectSuiteFacts } from './suiteFacts';

const archAlign = '2026-11-02T15:04:00Z';
const steerAlign = '2026-10-18T08:00:00Z';

function snapshot(builds: unknown[]): unknown {
  return { type: 'status', builds };
}

describe('projectSuiteFacts', () => {
  it('writes last align, open quality-loop tickets, and the AdviceLens gate for ArchLens and SteerCo', () => {
    const products = projectSuiteFacts(
      snapshot([
        {
          repo: 'mzworthington/archlens',
          workflow: 'CI & Deployment Pipeline',
          status: 'PASS',
          last_align_at: archAlign,
          open_quality_loop_tickets: 2,
          advice_lens_gate: 'on'
        },
        {
          repo: 'mzworthington/steerco',
          workflow: 'CI & Deployment',
          status: 'PASS',
          kit: {
            last_align_at: steerAlign,
            open_quality_loop_tickets: 0,
            advice_lens_gate: false
          }
        }
      ])
    );

    expect(products.map((product) => product.name)).toEqual(['ArchLens', 'SteerCo']);
    expect(products[0]?.facts.map((fact) => fact.text)).toEqual([
      'Last align: 2026-11-02',
      'Open quality-loop tickets: 2',
      'AdviceLens gate: on'
    ]);
    expect(products[1]?.facts.map((fact) => fact.text)).toEqual([
      'Last align: 2026-10-18',
      'Open quality-loop tickets: 0',
      'AdviceLens gate: off'
    ]);
  });

  it('shows the gap and does not treat a missing product as a healthy zero', () => {
    const products = projectSuiteFacts(
      snapshot([
        {
          repo: 'mzworthington/archlens',
          workflow: 'CI',
          status: 'PASS',
          last_align_at: archAlign,
          open_quality_loop_tickets: 1,
          advice_lens_gate: 'on'
        }
      ])
    );
    const steer = products.find((product) => product.name === 'SteerCo');
    expect(steer?.monitored).toBe(false);
    expect(steer?.gapText).toBe('Build monitor has no status');
    const rendered = [steer?.gapText, ...(steer?.facts.map((fact) => fact.text) ?? [])].join('\n');
    expect(rendered).not.toMatch(/Open quality-loop tickets: 0/);
    expect(rendered).not.toMatch(/AdviceLens gate: off/);
    expect(rendered).not.toMatch(/\b0\b/);
  });

  it('keeps a reported zero and a missing count apart on a watched repo', () => {
    const [reportedZero] = projectSuiteFacts(
      snapshot([
        {
          repo: 'mzworthington/archlens',
          workflow: 'CI',
          status: 'PASS',
          open_quality_loop_tickets: 0
        }
      ])
    );
    const [missingCount] = projectSuiteFacts(
      snapshot([
        {
          repo: 'mzworthington/archlens',
          workflow: 'CI',
          status: 'PASS',
          open_quality_loop_tickets: null,
          last_checked_at: archAlign
        }
      ])
    );
    expect(reportedZero?.facts.find((fact) => fact.id === 'tickets')?.text).toBe(
      'Open quality-loop tickets: 0'
    );
    expect(missingCount?.facts.find((fact) => fact.id === 'tickets')?.text).toBe(
      'Open quality-loop tickets: no status'
    );
    expect(missingCount?.facts.find((fact) => fact.id === 'align')?.text).toBe('Last align: no status');
  });

  it('reads the AdviceLens gate from the workflow list when the flag is absent', () => {
    const products = projectSuiteFacts(
      snapshot([
        { repo: 'mzworthington/archlens', workflow: 'AdviceLens gate', status: 'PASS' },
        { repo: 'mzworthington/steerco', workflow: 'CI & Deployment', status: 'PASS' }
      ])
    );
    expect(products[0]?.facts.find((fact) => fact.id === 'gate')?.text).toBe('AdviceLens gate: on');
    expect(products[1]?.facts.find((fact) => fact.id === 'gate')?.text).toBe('AdviceLens gate: off');
  });

  it('reads last align from an Align workflow timestamp on repo status', () => {
    const [arch] = projectSuiteFacts({
      repo: 'mzworthington/archlens',
      workflows: [{ workflow: 'Align', status: 'PASS', completed_at: '2026-09-01T00:00:00Z' }]
    });
    expect(arch?.facts.find((fact) => fact.id === 'align')?.text).toBe('Last align: 2026-09-01');
    expect(arch?.facts.find((fact) => fact.id === 'gate')?.text).toBe('AdviceLens gate: off');
  });

  it('does not call the gate off when the monitor names the repo without a workflow list', () => {
    const products = projectSuiteFacts({
      repos: [{ repo: 'mzworthington/steerco', status: 'PASS' }]
    });
    const steer = products.find((product) => product.name === 'SteerCo');
    expect(steer?.monitored).toBe(true);
    expect(steer?.facts.map((fact) => fact.text)).toEqual([
      'Last align: no status',
      'Open quality-loop tickets: no status',
      'AdviceLens gate: no status'
    ]);
    const arch = products.find((product) => product.name === 'ArchLens');
    expect(arch?.gapText).toBe('Build monitor has no status');
  });
});

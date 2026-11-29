import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { projectSuiteFacts } from '../used-in/suiteFacts';
import { UsedInSuite } from './UsedInSuite';

describe('UsedInSuite', () => {
  afterEach(() => {
    cleanup();
  });

  it('writes each fact in text for ArchLens and SteerCo', () => {
    const products = projectSuiteFacts({
      builds: [
        {
          repo: 'mzworthington/archlens',
          workflow: 'AdviceLens gate',
          status: 'PASS',
          last_align_at: '2026-11-02T15:04:00Z',
          open_quality_loop_tickets: 2
        },
        {
          repo: 'mzworthington/steerco',
          workflow: 'CI & Deployment',
          status: 'PASS',
          last_align_at: '2026-10-18T08:00:00Z',
          open_quality_loop_tickets: 0,
          advice_lens_gate: 'off'
        }
      ]
    });

    render(<UsedInSuite products={products} />);

    expect(screen.getByRole('heading', { name: 'ArchLens' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'SteerCo' })).toBeTruthy();
    expect(screen.getByText('Last align: 2026-11-02')).toBeTruthy();
    expect(screen.getByText('Open quality-loop tickets: 2')).toBeTruthy();
    expect(screen.getByText('AdviceLens gate: on')).toBeTruthy();
    expect(screen.getByText('Last align: 2026-10-18')).toBeTruthy();
    expect(screen.getByText('Open quality-loop tickets: 0')).toBeTruthy();
    expect(screen.getByText('AdviceLens gate: off')).toBeTruthy();
  });

  it('shows the gap in text and does not show a zero when SteerCo has no status', () => {
    const products = projectSuiteFacts({
      builds: [
        {
          repo: 'mzworthington/archlens',
          workflow: 'CI',
          status: 'PASS',
          last_align_at: '2026-11-02T15:04:00Z',
          open_quality_loop_tickets: 1,
          advice_lens_gate: 'on'
        }
      ]
    });

    render(<UsedInSuite products={products} />);

    const steer = screen.getByRole('region', { name: 'SteerCo' });
    expect(steer.textContent).toContain('Build monitor has no status');
    expect(steer.textContent).not.toMatch(/Open quality-loop tickets: 0/);
    expect(steer.textContent).not.toMatch(/AdviceLens gate: off/);
    expect(steer.textContent).not.toMatch(/\b0\b/);
  });
});

// @vitest-environment jsdom

import React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RankingSnapshot } from '../src/shared/types.js';
import { fetchRankingSnapshots } from '../src/client/services/api.js';
import { RankingTrends } from '../src/client/components/RankingTrends.js';

vi.mock('../src/client/services/api.js', () => ({ fetchRankingSnapshots: vi.fn() }));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const snapshot = (
  seasonYear: number,
  weekNumber: number,
  teams: RankingSnapshot['teams']
): RankingSnapshot => ({
  seasonYear,
  weekNumber,
  throughDate: `September ${weekNumber}`,
  fetchedAt: `${seasonYear}-09-${String(weekNumber).padStart(2, '0')}T12:00:00.000Z`,
  teams,
});

const history = [
  snapshot(2026, 1, [{ team: 'Georgia', rank: 7, rating: 90 }, { team: 'Alabama', rank: 2, rating: 98 }]),
  snapshot(2026, 2, [{ team: 'Alabama', rank: 1, rating: 101 }]),
  snapshot(2026, 3, [{ team: 'Georgia', rank: 4, rating: 95 }, { team: 'Alabama', rank: 1, rating: 103 }]),
  snapshot(2025, 1, [{ team: 'Georgia', rank: 8, rating: 88 }, { team: 'Alabama', rank: 3, rating: 97 }]),
  snapshot(2025, 3, [{ team: 'Georgia', rank: 5, rating: 94 }, { team: 'Alabama', rank: 1, rating: 104 }]),
];

let root: ReturnType<typeof createRoot> | null = null;
let container: HTMLDivElement | null = null;

const mountTrends = async () => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(<RankingTrends />);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

const changeSelect = async (label: string, value: string) => {
  const select = container?.querySelector<HTMLSelectElement>(`select[aria-label="${label}"]`);
  expect(select).toBeTruthy();
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set?.call(select, value);
    select?.dispatchEvent(new Event('change', { bubbles: true }));
  });
};

afterEach(async () => {
  if (root) await act(async () => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.resetAllMocks();
});

describe('RankingTrends', () => {
  it('explains when no weekly history is available', async () => {
    vi.mocked(fetchRankingSnapshots).mockResolvedValue([]);
    await mountTrends();

    expect(container?.textContent).toContain('No weekly ranking snapshots have been recorded yet');
  });

  it('selects seasons and teams and leaves breaks for missing weeks or team ratings', async () => {
    vi.mocked(fetchRankingSnapshots).mockResolvedValue(history);
    await mountTrends();

    expect(container?.querySelectorAll('[data-testid="rank-segment"]')).toHaveLength(0);
    expect(container?.textContent).toContain('Week 2');
    expect(container?.textContent).toContain('No rating');

    await changeSelect('Team', 'Alabama');
    expect(container?.querySelectorAll('[data-testid="rank-segment"]')).toHaveLength(1);
    expect(container?.querySelectorAll('[data-testid="rating-segment"]')).toHaveLength(1);
    expect(container?.textContent).toContain('Alabama weekly rankings for 2026');

    await changeSelect('Season', '2025');
    expect(container?.textContent).toContain('Georgia weekly rankings for 2025');
    expect(container?.querySelectorAll('[data-testid="rank-segment"]')).toHaveLength(0);
  });

  it('explains when only one snapshot exists', async () => {
    vi.mocked(fetchRankingSnapshots).mockResolvedValue([
      snapshot(2026, 4, [{ team: 'Georgia', rank: 1, rating: 101 }]),
    ]);
    await mountTrends();

    expect(container?.textContent).toContain('Only one weekly snapshot is available for 2026');
  });

  it('shows two decimal places for rating axis extrema that round to the same tenth', async () => {
    vi.mocked(fetchRankingSnapshots).mockResolvedValue([
      snapshot(2026, 1, [{ team: 'Georgia', rank: 1, rating: 90.01 }]),
      snapshot(2026, 2, [{ team: 'Georgia', rank: 2, rating: 90.04 }]),
    ]);
    await mountTrends();

    const ratingAxis = Array.from(container?.querySelectorAll<SVGSVGElement>('svg') ?? [])
      .find((chart) => chart.getAttribute('aria-label')?.toLowerCase().includes('rating'));
    expect(Array.from(ratingAxis?.querySelectorAll('text') ?? []).map((label) => label.textContent)).toEqual([
      'W1', 'W2', '90.04', '90.01',
    ]);
  });

  it('keeps charts at a readable minimum width inside horizontal scroll regions', async () => {
    vi.mocked(fetchRankingSnapshots).mockResolvedValue(history);
    await mountTrends();

    const charts = container?.querySelectorAll<SVGSVGElement>('svg') ?? [];
    expect(charts).toHaveLength(2);
    charts.forEach((chart) => {
      expect(chart.classList.contains('min-w-[680px]')).toBe(true);
      expect(chart.parentElement?.classList.contains('overflow-x-auto')).toBe(true);
    });
  });

  it('shows API errors and can retry the request', async () => {
    vi.mocked(fetchRankingSnapshots)
      .mockRejectedValueOnce(new Error('history unavailable'))
      .mockResolvedValueOnce([]);
    await mountTrends();

    expect(container?.querySelector('[role="alert"]')?.textContent).toContain('history unavailable');
    const retryButton = Array.from(container!.querySelectorAll('button')).find((button) => button.textContent === 'Retry');
    expect(retryButton).toBeTruthy();
    await act(async () => {
      retryButton?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(container?.textContent).toContain('No weekly ranking snapshots have been recorded yet');
  });
});
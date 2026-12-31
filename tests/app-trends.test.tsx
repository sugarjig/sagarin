// @vitest-environment jsdom

import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { App } from '../src/client/App.js';
import { fetchAllData, fetchRankingSnapshots, refreshRatings } from '../src/client/services/api.js';

vi.mock('../src/client/services/api.js', () => ({
  fetchAllData: vi.fn(),
  fetchRankingSnapshots: vi.fn(),
  refreshRatings: vi.fn(),
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const history = [{
  seasonYear: 2025,
  weekNumber: 1,
  throughDate: '',
  fetchedAt: '2025-09-01T00:00:00.000Z',
  teams: [{ team: 'Example', rank: 1, rating: 90 }],
}];
const refreshedHistory = [{
  ...history[0],
  fetchedAt: '2025-09-02T00:00:00.000Z',
  teams: [{ team: 'Example', rank: 1, rating: 91 }],
}];

let root: ReturnType<typeof createRoot> | null = null;
let container: HTMLDivElement | null = null;

const mountApp = async () => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(<App />);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

const openTrends = async () => {
  const trendsButton = Array.from(container!.querySelectorAll('button'))
    .find((button) => button.textContent?.includes('Ranking Trends'));
  expect(trendsButton).toBeTruthy();
  await act(async () => {
    trendsButton?.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

afterEach(async () => {
  if (root) await act(async () => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.resetAllMocks();
});

it('loads persisted trends when current ratings fail to load', async () => {
  vi.mocked(fetchAllData).mockRejectedValue(new Error('upstream unavailable'));
  vi.mocked(fetchRankingSnapshots).mockResolvedValue(history);
  await mountApp();

  await openTrends();

  expect(fetchRankingSnapshots).toHaveBeenCalledOnce();
  expect(container?.textContent).toContain('Example weekly rankings for 2025');
});

it('loads persisted trends while current ratings are still loading', async () => {
  vi.mocked(fetchAllData).mockReturnValue(new Promise(() => undefined));
  vi.mocked(fetchRankingSnapshots).mockResolvedValue(history);
  await mountApp();

  await openTrends();

  expect(fetchRankingSnapshots).toHaveBeenCalledOnce();
  expect(container?.textContent).toContain('Example weekly rankings for 2025');
});

it('reloads persisted trends after a successful refresh while the tab stays open', async () => {
  vi.mocked(fetchAllData).mockRejectedValue(new Error('upstream unavailable'));
  vi.mocked(fetchRankingSnapshots)
    .mockResolvedValueOnce(history)
    .mockResolvedValueOnce(refreshedHistory);
  vi.mocked(refreshRatings).mockResolvedValue({
    success: true,
    message: 'refreshed',
    cacheStatus: {
      isCached: true,
      lastFetchedAt: '2025-09-02T00:00:00.000Z',
      cacheExpiresAt: '2025-09-03T00:00:00.000Z',
      ttlSeconds: 86400,
      metadata: null,
    },
  });
  await mountApp();
  await openTrends();

  const refreshButton = Array.from(container!.querySelectorAll('button'))
    .find((button) => button.textContent?.includes('Refresh'));
  expect(refreshButton).toBeTruthy();
  await act(async () => {
    refreshButton?.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  expect(fetchRankingSnapshots).toHaveBeenCalledTimes(2);
  expect(Array.from(container!.querySelectorAll('svg title')).map((title) => title.textContent))
    .toContain('Overall rank (lower is better) for Example');
  expect(container?.textContent).toContain('91.00');
});
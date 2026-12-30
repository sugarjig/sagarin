// @vitest-environment jsdom

import React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import fs from 'fs';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseSagarinText } from '../src/server/parser.js';
import { App } from '../src/client/App.js';
import { fetchAllData } from '../src/client/services/api.js';

vi.mock('../src/client/services/api.js', () => ({
  fetchAllData: vi.fn(),
  refreshRatings: vi.fn(),
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const fixturePath = path.resolve(__dirname, 'fixtures/sample-sagarin.htm');
const dataset = parseSagarinText(fs.readFileSync(fixturePath, 'utf-8'));
const cacheStatus = {
  isCached: true,
  lastFetchedAt: '2026-12-30T12:00:00.000Z',
  cacheExpiresAt: '2026-12-30T13:00:00.000Z',
  ttlSeconds: 3600,
  metadata: dataset.metadata,
};

const apiResponse = (overrides: Partial<typeof dataset> = {}) => ({
  dataset: { ...dataset, ...overrides },
  fromCache: true,
  cacheStatus,
});

const storageValues = new Map<string, string>();
const testStorage: Storage = {
  get length() {
    return storageValues.size;
  },
  clear: () => storageValues.clear(),
  getItem: (key) => storageValues.get(key) ?? null,
  key: (index) => Array.from(storageValues.keys())[index] ?? null,
  removeItem: (key) => storageValues.delete(key),
  setItem: (key, value) => storageValues.set(key, String(value)),
};

const makeGame = (gameIndex: number, favoriteTeam: string, underdogTeam: string) => ({
  ...dataset.predictions[0],
  gameIndex,
  favoriteTeam,
  underdogTeam,
});

let root: ReturnType<typeof createRoot> | null = null;
let appContainer: HTMLDivElement | null = null;
const localStorageDescriptor = Object.getOwnPropertyDescriptor(window, 'localStorage');

beforeEach(() => {
  storageValues.clear();
  Object.defineProperty(window, 'localStorage', { configurable: true, value: testStorage });
});

const mountApp = async (response = apiResponse()) => {
  vi.mocked(fetchAllData).mockResolvedValue(response as Awaited<ReturnType<typeof fetchAllData>>);
  appContainer = document.createElement('div');
  document.body.append(appContainer);
  root = createRoot(appContainer);
  await act(async () => root?.render(<App />));
};

const clickButton = async (name: string) => {
  const button = Array.from(appContainer!.querySelectorAll('button')).find(
    (candidate) => candidate.getAttribute('aria-label') === name || candidate.textContent?.trim() === name
  );
  expect(button, `button ${name}`).toBeDefined();
  await act(async () => button!.click());
};

const clickTeamFavorite = (teamName: string, action: 'Add' | 'Remove' = 'Add') =>
  clickButton(`${action} ${teamName} from favorites`);

const clickTab = (name: string) => clickButton(name);

const dispatchStorageChange = async (key: string | null, newValue: string | null) => {
  await act(async () => {
    const event = new Event('storage');
    Object.defineProperties(event, {
      key: { value: key },
      newValue: { value: newValue },
      storageArea: { value: testStorage },
    });
    window.dispatchEvent(event);
  });
};

const changeSearch = async (input: HTMLInputElement, value: string) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

afterEach(async () => {
  if (root) {
    await act(async () => root?.unmount());
  }
  appContainer?.remove();
  root = null;
  appContainer = null;
  if (localStorageDescriptor) {
    Object.defineProperty(window, 'localStorage', localStorageDescriptor);
  } else {
    Reflect.deleteProperty(window, 'localStorage');
  }
  storageValues.clear();
  vi.resetAllMocks();
});

describe('favorites and watchlist', () => {
  it('pins and unpins teams and persists selections across remounts', async () => {
    await mountApp();

    await clickTeamFavorite('Georgia');
    expect(window.localStorage.getItem('sagarin-favorites')).toBe('["Georgia"]');
    await clickTab('Watchlist');
    expect(appContainer?.textContent).toContain('Georgia');

    await act(async () => root?.unmount());
    root = null;
    appContainer?.remove();
    appContainer = null;
    await mountApp();
    await clickTab('Watchlist');
    expect(appContainer?.textContent).toContain('Georgia');

    await clickTeamFavorite('Georgia', 'Remove');
    expect(appContainer?.textContent).toContain('No favorite teams yet.');
    expect(window.localStorage.getItem('sagarin-favorites')).toBe('[]');
  });

  it('preserves favorites updated in another tab when toggling locally', async () => {
    window.localStorage.setItem('sagarin-favorites', JSON.stringify(['Georgia']));
    await mountApp();

    const updatedByAnotherTab = ['Georgia', 'Georgia Tech'];
    window.localStorage.setItem('sagarin-favorites', JSON.stringify(updatedByAnotherTab));
    await dispatchStorageChange('sagarin-favorites', JSON.stringify(updatedByAnotherTab));
    await clickTeamFavorite('Oregon');

    expect(JSON.parse(window.localStorage.getItem('sagarin-favorites')!)).toEqual([
      'Georgia',
      'Georgia Tech',
      'Oregon',
    ]);

    const updatedWithoutEvent = ['Georgia', 'Georgia Tech', 'Oregon', 'Alabama'];
    window.localStorage.setItem('sagarin-favorites', JSON.stringify(updatedWithoutEvent));
    await clickTeamFavorite('Clemson');
    expect(JSON.parse(window.localStorage.getItem('sagarin-favorites')!)).toEqual([
      ...updatedWithoutEvent,
      'Clemson',
    ]);
  });

  it('synchronizes favorite removals and storage clears from another tab', async () => {
    window.localStorage.setItem('sagarin-favorites', JSON.stringify(['Georgia']));
    await mountApp();

    window.localStorage.setItem('sagarin-favorites', JSON.stringify(['Georgia Tech']));
    await dispatchStorageChange('sagarin-favorites', JSON.stringify(['Georgia Tech']));
    await clickTab('Watchlist');
    expect(appContainer?.querySelector('[aria-label="View Georgia Tech team profile"]')).not.toBeNull();
    expect(appContainer?.querySelector('[aria-label="View Georgia team profile"]')).toBeNull();

    window.localStorage.clear();
    await dispatchStorageChange(null, null);
    expect(appContainer?.textContent).toContain('No favorite teams yet.');
  });

  it('shows saved teams in the watchlist even when leaderboard filters exclude them', async () => {
    await mountApp();
    await clickTeamFavorite('Georgia');
    const searchInput = appContainer?.querySelector<HTMLInputElement>(
      'input[placeholder^="Search teams or conferences"]'
    );
    expect(searchInput).toBeDefined();
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(searchInput, 'Georgia Tech');
      searchInput?.dispatchEvent(new Event('input', { bubbles: true }));
    });

    await clickTab('Watchlist');
    expect(appContainer?.querySelector('[aria-label="View Georgia team profile"]')).toBeDefined();
  });

  it('uses a search-specific empty message for watchlist predictions in every model', async () => {
    window.localStorage.setItem('sagarin-favorites', JSON.stringify(['Georgia']));
    await mountApp();
    await clickTab('Watchlist');

    const searchInput = appContainer?.querySelector<HTMLInputElement>(
      'input[placeholder^="Filter matchup by team"]'
    );
    expect(searchInput).toBeDefined();
    await changeSearch(searchInput!, 'no matching team');
    expect(appContainer?.textContent).toContain('No games match your search.');
    expect(appContainer?.textContent).not.toContain('No upcoming games match your favorites.');

    await clickButton('Home-Away Adjusted');
    expect(appContainer?.textContent).toContain('No games match your search.');
    await clickButton('Eigenvector Analysis');
    expect(appContainer?.textContent).toContain('No games match your search.');
  });

  it('opens a saved team profile and returns to the watchlist', async () => {
    window.localStorage.setItem('sagarin-favorites', JSON.stringify(['Georgia']));
    await mountApp();
    await clickTab('Watchlist');
    await clickButton('View Georgia team profile');

    expect(appContainer?.textContent).toContain('National rank');
    await clickButton('Back to watchlist');
    expect(appContainer?.textContent).toContain('Your Watchlist');
  });

  it('matches exact favorite and underdog names once in each prediction model', async () => {
    window.localStorage.setItem('sagarin-favorites', JSON.stringify(['Georgia', 'Georgia Tech']));
    const standardGame = makeGame(1, 'Georgia', 'Georgia Tech');
    const similarlyNamedGame = makeGame(2, 'Georgia State', 'Texas');
    await mountApp(apiResponse({
      predictions: [standardGame, similarlyNamedGame],
      experimentalPredictions: [makeGame(3, 'Georgia Tech', 'Georgia'), similarlyNamedGame],
      eigenvectorPredictions: [
        { ...dataset.eigenvectorPredictions[0], gameIndex: 4, favoriteTeam: 'Georgia', underdogTeam: 'Georgia Tech' },
        { ...dataset.eigenvectorPredictions[0], gameIndex: 5, favoriteTeam: 'Georgia State', underdogTeam: 'Texas' },
      ],
    }));
    await clickTab('Watchlist');

    expect(appContainer?.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(appContainer?.textContent).toContain('Georgia Tech');
    expect(appContainer?.textContent).not.toContain('Georgia State');

    await clickButton('Home-Away Adjusted');
    expect(appContainer?.querySelectorAll('tbody tr')).toHaveLength(1);
    await clickButton('Eigenvector Analysis');
    expect(appContainer?.querySelectorAll('tbody tr')).toHaveLength(1);
  });

  it('explains when a prediction model has no games for saved teams', async () => {
    window.localStorage.setItem('sagarin-favorites', JSON.stringify(['Georgia']));
    const unrelatedStandard = makeGame(1, 'Oregon', 'Texas');
    await mountApp(apiResponse({
      predictions: [unrelatedStandard],
      experimentalPredictions: [unrelatedStandard],
      eigenvectorPredictions: [{
        ...dataset.eigenvectorPredictions[0],
        favoriteTeam: 'Oregon',
        underdogTeam: 'Texas',
      }],
    }));
    await clickTab('Watchlist');

    expect(appContainer?.textContent).toContain('No upcoming games match your favorites.');
    await clickButton('Home-Away Adjusted');
    expect(appContainer?.textContent).toContain('No upcoming games match your favorites.');
    await clickButton('Eigenvector Analysis');
    expect(appContainer?.textContent).toContain('No upcoming games match your favorites.');
  });

  it('keeps teams absent from current ratings visible and removable', async () => {
    window.localStorage.setItem('sagarin-favorites', JSON.stringify(['Removed Team']));
    await mountApp();
    await clickTab('Watchlist');

    expect(appContainer?.textContent).toContain('Removed Team');
    expect(appContainer?.textContent).toContain('no longer has a current rating');
    await clickTeamFavorite('Removed Team', 'Remove');
    expect(appContainer?.textContent).toContain('No favorite teams yet.');
  });

  it('ignores malformed stored data and remains usable when storage is unavailable', async () => {
    window.localStorage.setItem('sagarin-favorites', '{not json');
    await mountApp();
    await clickTab('Watchlist');
    expect(appContainer?.textContent).toContain('No favorite teams yet.');

    await act(async () => root?.unmount());
    root = null;
    appContainer?.remove();
    appContainer = null;
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get: () => { throw new Error('Storage unavailable'); },
    });
    await mountApp();
    await clickTeamFavorite('Georgia');
    await clickTab('Watchlist');

    expect(appContainer?.textContent).toContain('Georgia');
    expect(appContainer?.textContent).toContain('Favorites could not be saved');

    const updatedByAnotherTab = JSON.stringify(['Georgia Tech']);
    storageValues.set('sagarin-favorites', updatedByAnotherTab);
    await dispatchStorageChange('sagarin-favorites', updatedByAnotherTab);
    expect(appContainer?.querySelector('[aria-label="View Georgia Tech team profile"]')).not.toBeNull();
    expect(appContainer?.querySelector('[aria-label="View Georgia team profile"]')).not.toBeNull();

    Object.defineProperty(window, 'localStorage', { configurable: true, value: testStorage });
    await clickTab('Team Leaderboard266');
    await clickTeamFavorite('Oregon');
    expect(JSON.parse(window.localStorage.getItem('sagarin-favorites')!)).toEqual([
      'Georgia Tech',
      'Georgia',
      'Oregon',
    ]);
    expect(appContainer?.textContent).not.toContain('Favorites could not be saved');
  });
});
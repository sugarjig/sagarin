// @vitest-environment jsdom

import React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'fs';
import path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseSagarinText } from '../src/server/parser.js';
import { TeamComparison } from '../src/client/components/TeamComparison.js';
import { App } from '../src/client/App.js';
import { fetchAllData, refreshRatings } from '../src/client/services/api.js';

vi.mock('../src/client/services/api.js', () => ({
  fetchAllData: vi.fn(),
  refreshRatings: vi.fn(),
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const fixturePath = path.resolve(__dirname, 'fixtures/sample-sagarin.htm');
const dataset = parseSagarinText(fs.readFileSync(fixturePath, 'utf-8'));
const firstTeam = dataset.teams.find((team) => team.team === 'Georgia')!;
const secondTeam = dataset.teams.find((team) => team.team === 'Georgia Tech')!;
const firstComparisonTeam = {
  ...firstTeam,
  rank: 1,
  rating: 101.01,
  wins: 2,
  losses: 3,
  scheduleRating: 90.09,
  scheduleRank: 4,
  vsTop10Wins: 5,
  vsTop10Losses: 6,
  vsTop30Wins: 7,
  vsTop30Losses: 8,
  predictor: { rating: 80.08, rank: 9 },
  goldenMean: { rating: 70.07, rank: 10 },
  recent: { rating: 60.06, rank: 11 },
  strongRecent: { rating: 50.05, rank: 12 },
};
const secondComparisonTeam = {
  ...secondTeam,
  rank: 21,
  rating: 201.01,
  wins: 12,
  losses: 13,
  scheduleRating: 190.09,
  scheduleRank: 24,
  vsTop10Wins: 15,
  vsTop10Losses: 16,
  vsTop30Wins: 17,
  vsTop30Losses: 18,
  predictor: { rating: 180.08, rank: 19 },
  goldenMean: { rating: 170.07, rank: 20 },
  recent: { rating: 160.06, rank: 21 },
  strongRecent: { rating: 150.05, rank: 22 },
};

const renderComparison = (
  teams = dataset.teams,
  firstTeamName: string | null = null,
  secondTeamName: string | null = null
) => renderToStaticMarkup(
  <TeamComparison
    teams={teams}
    firstTeamName={firstTeamName}
    secondTeamName={secondTeamName}
    onFirstTeamChange={() => undefined}
    onSecondTeamChange={() => undefined}
  />
);

const parseMarkup = (markup: string) => {
  const container = document.createElement('div');
  container.innerHTML = markup;
  return container;
};

const cacheStatus = {
  isCached: true,
  lastFetchedAt: '2026-12-30T12:00:00.000Z',
  cacheExpiresAt: '2026-12-30T13:00:00.000Z',
  ttlSeconds: 3600,
  metadata: dataset.metadata,
};

const apiResponse = (teams = dataset.teams) => ({
  dataset: { ...dataset, teams },
  fromCache: true,
  cacheStatus,
});

let root: ReturnType<typeof createRoot> | null = null;
let appContainer: HTMLDivElement | null = null;

afterEach(async () => {
  if (root) {
    await act(async () => root?.unmount());
  }
  appContainer?.remove();
  root = null;
  appContainer = null;
  vi.resetAllMocks();
});

describe('team comparisons', () => {
  it('renders both teams’ rating, rank, records, schedule strength, and sub-model metrics', () => {
    const markup = parseMarkup(renderComparison(
      [firstComparisonTeam, secondComparisonTeam],
      firstComparisonTeam.team,
      secondComparisonTeam.team
    ));
    const headers = Array.from(markup.querySelectorAll('thead th'), (cell) => cell.textContent?.trim());
    const rows = Array.from(markup.querySelectorAll('tbody tr'), (row) =>
      Array.from(row.cells, (cell) => cell.textContent?.trim())
    );

    expect(headers).toEqual(['Metric', firstComparisonTeam.team, secondComparisonTeam.team]);
    expect(rows).toEqual([
      ['Overall rating', '101.01', '201.01'],
      ['National rank', '#1', '#21'],
      ['Record', '2-3', '12-13'],
      ['Schedule strength', '90.09', '190.09'],
      ['Schedule strength rank', '#4', '#24'],
      ['Record vs. Top 10', '5-6', '15-16'],
      ['Record vs. Top 30', '7-8', '17-18'],
      ['Predictor', '80.08 (rank #9)', '180.08 (rank #19)'],
      ['Golden Mean', '70.07 (rank #10)', '170.07 (rank #20)'],
      ['Recent', '60.06 (rank #11)', '160.06 (rank #21)'],
      ['Strong Recent', '50.05 (rank #12)', '150.05 (rank #22)'],
    ]);
  });

  it('renders accessible selectors in alphabetical order and prevents selecting the same team twice', () => {
    const unratedTeam = { ...firstTeam, team: '***UNRATED***' };
    const markup = renderComparison(
      [...dataset.teams, unratedTeam],
      firstTeam.team,
      secondTeam.team
    );
    const georgiaOption = markup.indexOf('value="Georgia"');
    const georgiaTechOption = markup.indexOf('value="Georgia Tech"');

    expect(markup).toContain('aria-label="First team"');
    expect(markup).toContain('aria-label="Second team"');
    expect(markup).not.toContain('value="***UNRATED***"');
    expect(georgiaOption).toBeLessThan(georgiaTechOption);
    expect(markup).toMatch(/value="Georgia Tech"[^>]*disabled/);
    expect(markup).toMatch(/value="Georgia"[^>]*disabled/);
  });

  it('shows prompts for empty and partial selections', () => {
    const empty = renderComparison(dataset.teams);
    const partial = renderComparison(dataset.teams, firstTeam.team);

    expect(empty).toContain('Select a team');
    expect(partial).toContain(firstTeam.team);
    expect(partial).toContain('Second team');
    expect(partial).toContain('Select a team');
  });

  it('shows unavailable for a missing optional model', () => {
    const teamWithoutStrongRecent = { ...firstTeam, strongRecent: undefined };
    const markup = renderComparison([teamWithoutStrongRecent], teamWithoutStrongRecent.team);

    expect(markup).toContain('Strong Recent');
    expect(markup).toContain('Unavailable');
  });

  it.each([
    ['first', firstTeam.team, secondTeam.team],
    ['second', secondTeam.team, firstTeam.team],
  ])('keeps the %s selected team visible when it disappears after an App refresh', async (_side, removedTeamName, retainedTeamName) => {
    const teamsAfterRefresh = dataset.teams.filter((team) => team.team !== removedTeamName);
    vi.mocked(fetchAllData)
      .mockResolvedValueOnce(apiResponse())
      .mockResolvedValueOnce(apiResponse(teamsAfterRefresh));
    vi.mocked(refreshRatings).mockResolvedValue({
      success: true,
      message: 'refreshed',
      cacheStatus,
    });

    appContainer = document.createElement('div');
    document.body.append(appContainer);
    root = createRoot(appContainer);
    await act(async () => {
      root?.render(<App />);
    });

    const comparisonTab = Array.from(appContainer.querySelectorAll('button'))
      .find((button) => button.textContent?.trim() === 'Head-to-Head')!;
    await act(async () => comparisonTab.click());

    const firstSelect = appContainer.querySelector<HTMLSelectElement>('select[aria-label="First team"]')!;
    const secondSelect = appContainer.querySelector<HTMLSelectElement>('select[aria-label="Second team"]')!;
    const setSelectValue = async (select: HTMLSelectElement, value: string) => {
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set?.call(select, value);
        select.dispatchEvent(new Event('change', { bubbles: true }));
      });
    };

    await setSelectValue(firstSelect, firstTeam.team);
    await setSelectValue(secondSelect, secondTeam.team);

    const refreshButton = Array.from(appContainer.querySelectorAll('button'))
      .find((button) => button.textContent?.trim() === 'Refresh')!;
    await act(async () => refreshButton.click());

    const selectedTeam = removedTeamName === firstTeam.team ? firstSelect : secondSelect;
    expect(selectedTeam.value).toBe(removedTeamName);
    expect(selectedTeam.selectedOptions[0].textContent).toContain('(no longer available)');
    const unavailableColumnIndex = removedTeamName === firstTeam.team ? 1 : 2;
    expect(appContainer.querySelectorAll('thead th')[unavailableColumnIndex].textContent)
      .toContain(`${removedTeamName} (unavailable)`);
    expect(appContainer.querySelectorAll('tbody tr')[0].cells[unavailableColumnIndex].textContent)
      .toContain('unavailable');
    expect(appContainer.textContent).toContain(retainedTeamName);
    expect(refreshRatings).toHaveBeenCalledTimes(1);
    expect(fetchAllData).toHaveBeenCalledTimes(2);
  });

  it('explains when fewer than two rated teams are available', () => {
    const oneTeamMarkup = renderComparison([firstTeam]);
    const noTeamsMarkup = renderComparison([]);

    expect(oneTeamMarkup).toContain('Only one rated team is currently available');
    expect(noTeamsMarkup).toContain('No rated teams are currently available');
    expect(noTeamsMarkup).toContain('aria-label="First team"');
    expect(noTeamsMarkup).toContain('aria-label="Second team"');
  });
});
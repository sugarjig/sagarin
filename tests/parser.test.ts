import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  parseSagarinText,
  parseMetadata,
  parseTeamRatings,
  parseConferenceRankings,
  parseGamePredictions,
  parseEigenvectorPredictions,
} from '../src/server/parser.js';

describe('Sagarin Parser', () => {
  const fixturePath = path.resolve(__dirname, 'fixtures/sample-sagarin.htm');
  const sampleHtml = fs.readFileSync(fixturePath, 'utf-8');

  it('parses metadata correctly', () => {
    const metadata = parseMetadata(sampleHtml);
    expect(metadata.seasonYear).toBe(2026);
    expect(metadata.weekNumber).toBe(18);
    expect(metadata.homeAdvantage).toBeCloseTo(2.67);
    expect(metadata.totalTeamsRated).toBe(266);
    expect(metadata.throughDate).toMatch(/December 26/i);
  });

  it('parses all team ratings with accurate column values', () => {
    const teams = parseTeamRatings(sampleHtml);
    expect(teams.length).toBeGreaterThanOrEqual(266);

    // Verify top ranked team (Georgia)
    const topTeam = teams[0];
    expect(topTeam.rank).toBe(1);
    expect(topTeam.team).toBe('Georgia');
    expect(topTeam.division).toBe('A');
    expect(topTeam.rating).toBeCloseTo(104.30);
    expect(topTeam.wins).toBe(12);
    expect(topTeam.losses).toBe(1);
    expect(topTeam.scheduleRating).toBeCloseTo(78.92);
    expect(topTeam.scheduleRank).toBe(17);
    expect(topTeam.vsTop10Wins).toBe(1);
    expect(topTeam.vsTop10Losses).toBe(0);
    expect(topTeam.vsTop30Wins).toBe(6);
    expect(topTeam.vsTop30Losses).toBe(1);
    expect(topTeam.predictor.rating).toBeCloseTo(104.94);
    expect(topTeam.predictor.rank).toBe(1);
    expect(topTeam.goldenMean.rating).toBeCloseTo(101.96);
    expect(topTeam.goldenMean.rank).toBe(1);
    expect(topTeam.recent.rating).toBeCloseTo(103.56);
    expect(topTeam.recent.rank).toBe(1);
    expect(topTeam.strongRecent?.rating).toBeCloseTo(106.63);
    expect(topTeam.strongRecent?.rank).toBe(1);
    expect(topTeam.conference).toBe('SEC');

    // Verify team with multi-word name and AA division
    const presbyterian = teams.find(t => t.team === 'Presbyterian College');
    expect(presbyterian).toBeDefined();
    expect(presbyterian?.division).toBe('AA');
    expect(presbyterian?.conference).toBe('PIONEER');

    // Verify team with hyphenated name
    const miami = teams.find(t => t.team === 'Miami-Florida');
    expect(miami).toBeDefined();
    expect(miami?.conference).toBe('ACC');

    // Verify unrated handling if present
    const unrated = teams.find(t => t.team === '***UNRATED***');
    if (unrated) {
      expect(unrated.rating).toBeLessThan(0);
    }
  });

  it('handles tied team ranks without dropping teams', () => {
    const tiedText = `
   1  Team Alpha           A  = 100.00   10   0   70.00(   1)    0   0  |    0   0  |  100.00    1 |  100.00    1 |  100.00    1 |  100.00    1  CONF_A              (A)
   1  Team Beta            A  = 100.00   10   0   70.00(   1)    0   0  |    0   0  |  100.00    1 |  100.00    1 |  100.00    1 |  100.00    1  CONF_B              (A)
Conference Rankings
`;
    const teams = parseTeamRatings(tiedText);
    expect(teams).toHaveLength(2);
    expect(teams.map(t => t.team)).toEqual(['Team Alpha', 'Team Beta']);
  });

  it('parses conference rankings accurately', () => {
    const conferences = parseConferenceRankings(sampleHtml);
    expect(conferences.length).toBeGreaterThanOrEqual(20);

    // Verify SEC rank #1
    const sec = conferences.find(c => c.name === 'SEC');
    expect(sec).toBeDefined();
    expect(sec?.rank).toBe(1);
    expect(sec?.division).toBe('A');
    expect(sec?.centralMean).toBeCloseTo(83.92);
    expect(sec?.simpleAverage).toBeCloseTo(84.15);
    expect(sec?.teamsCount).toBe(16);
    expect(sec?.win50).toBeCloseTo(83.92);

    // Verify Big Ten
    const bigTen = conferences.find(c => c.name === 'BIG TEN');
    expect(bigTen).toBeDefined();
    expect(bigTen?.rank).toBe(3);
    expect(bigTen?.teamsCount).toBe(18);
  });

  it('parses game predictions correctly', () => {
    const dataset = parseSagarinText(sampleHtml);
    expect(dataset.predictions.length).toBeGreaterThan(0);

    const game1 = dataset.predictions[0];
    expect(game1.gameIndex).toBe(1);
    expect(game1.locationType).toBe('N');
    expect(game1.favoriteTeam).toBe('Virginia Tech');
    expect(game1.favoriteHome).toBe(false);
    expect(game1.underdogTeam).toBe('Army West Point');
    expect(game1.underdogHome).toBe(true);
    expect(game1.ratingSpread).toBeCloseTo(4.42);
    expect(game1.predictorSpread).toBeCloseTo(5.12);
    expect(game1.moneyLine).toBe(163);
    expect(game1.winProbability).toBe(62);
    expect(game1.projectedTotalScore).toBeCloseTo(55.65);

    // Verify experimental predictions
    expect(dataset.experimentalPredictions.length).toBeGreaterThan(0);
    const expGame1 = dataset.experimentalPredictions[0];
    expect(expGame1.gameIndex).toBe(1);
    expect(expGame1.ratingSpread).toBeCloseTo(3.40);
  });

  it('parses eigenvector analysis predictions', () => {
    const dataset = parseSagarinText(sampleHtml);
    expect(dataset.eigenvectorPredictions.length).toBeGreaterThan(0);

    const eigen1 = dataset.eigenvectorPredictions[0];
    expect(eigen1.gameIndex).toBe(1);
    expect(eigen1.locationType).toBe('N');
    expect(eigen1.favoriteTeam).toBe('Army West Point');
    expect(eigen1.favoriteHome).toBe(true);
    expect(eigen1.spread).toBeCloseTo(7.18);
    expect(eigen1.odds).toBe(217);
    expect(eigen1.confidencePercent).toBe(69);
    expect(eigen1.underdogTeam).toBe('Virginia Tech');
    expect(eigen1.underdogHome).toBe(false);
  });
});

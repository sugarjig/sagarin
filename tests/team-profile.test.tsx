import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { parseSagarinText } from '../src/server/parser.js';
import { RatingsTable } from '../src/client/components/RatingsTable.js';
import { getTeamProfileData, TeamProfile } from '../src/client/components/TeamProfile.js';

const fixturePath = path.resolve(__dirname, 'fixtures/sample-sagarin.htm');
const dataset = parseSagarinText(fs.readFileSync(fixturePath, 'utf-8'));

describe('team profiles', () => {
  it('resolves a team by exact name rather than a similar name', () => {
    const profile = getTeamProfileData('Georgia', dataset.teams, dataset.predictions);

    expect(profile.team?.team).toBe('Georgia');
    expect(profile.team?.team).not.toBe('Georgia Tech');
  });

  it('includes predictions where the team is either favorite or underdog', () => {
    const favoriteGame = dataset.predictions[0];
    const underdogGame = { ...favoriteGame, gameIndex: favoriteGame.gameIndex + 100 };
    const predictions = [
      favoriteGame,
      { ...underdogGame, favoriteTeam: 'Another Team', underdogTeam: favoriteGame.favoriteTeam },
    ];
    const profile = getTeamProfileData(
      favoriteGame.favoriteTeam,
      dataset.teams,
      predictions
    );

    expect(profile.predictions).toHaveLength(2);
    expect(profile.predictions.map((game) => game.gameIndex)).toEqual([
      favoriteGame.gameIndex,
      favoriteGame.gameIndex + 100,
    ]);
  });

  it('matches prediction participants exactly and handles teams with no projected games', () => {
    const game = dataset.predictions[0];
    const similarNameGame = { ...game, gameIndex: game.gameIndex + 1, favoriteTeam: `${game.favoriteTeam} State` };
    const teamProfile = getTeamProfileData(
      game.favoriteTeam,
      dataset.teams,
      [game, similarNameGame]
    );
    const noGames = getTeamProfileData('Georgia', dataset.teams, []);

    expect(teamProfile.predictions).toEqual([game]);
    expect(noGames.team?.team).toBe('Georgia');
    expect(noGames.predictions).toEqual([]);
  });

  it('renders ratings, top-opponent records, optional models, and fixture projections', () => {
    const prediction = dataset.predictions[0];
    const profile = getTeamProfileData(prediction.favoriteTeam, dataset.teams, [prediction]);
    const markup = renderToStaticMarkup(
      <TeamProfile
        teamName={prediction.favoriteTeam}
        team={profile.team}
        predictions={profile.predictions}
        onBack={() => undefined}
      />
    );

    expect(markup).toContain(prediction.favoriteTeam);
    expect(markup).toContain('vs. Top 10');
    expect(markup).toContain('vs. Top 30');
    expect(markup).toContain('Strong Recent');
    expect(markup).toContain('Standard feed projections');
    expect(markup).toContain('Feed-designated home/closer team');
    expect(markup).toContain('Neutral site');
  });

  it('attributes the spread and win probability to the favorite on either team profile', () => {
    const game = dataset.predictions.find(
      (prediction) =>
        prediction.favoriteTeam === 'Virginia Tech' && prediction.underdogTeam === 'Army West Point'
    );
    expect(game).toBeDefined();

    for (const teamName of [game!.favoriteTeam, game!.underdogTeam]) {
      const profile = getTeamProfileData(teamName, dataset.teams, [game!]);
      const markup = renderToStaticMarkup(
        <TeamProfile
          teamName={teamName}
          team={profile.team}
          predictions={profile.predictions}
          onBack={() => undefined}
        />
      );

      expect(markup).toContain('Virginia Tech spread');
      expect(markup).toContain('Virginia Tech win probability');
      expect(markup).not.toContain('>Win probability</dt>');
    }
  });

  it('labels the feed marker as home/closer and keeps the missing-marker fallback', () => {
    const closebyGame = dataset.predictions.find(
      (prediction) =>
        prediction.favoriteTeam === 'Oregon' && prediction.underdogTeam === 'Houston' && prediction.locationType === 'C'
    );
    expect(closebyGame).toBeDefined();

    const profile = getTeamProfileData('Houston', dataset.teams, [closebyGame!]);
    const markup = renderToStaticMarkup(
      <TeamProfile
        teamName="Houston"
        team={profile.team}
        predictions={profile.predictions}
        onBack={() => undefined}
      />
    );
    expect(markup).toContain('Closeby');
    expect(markup).toContain('Feed-designated home/closer team: Houston');
    expect(markup).not.toContain('Feed-designated home team: Houston');

    const noMarkerGame = { ...closebyGame!, favoriteHome: false, underdogHome: false };
    const noMarkerProfile = getTeamProfileData('Houston', dataset.teams, [noMarkerGame]);
    const noMarkerMarkup = renderToStaticMarkup(
      <TeamProfile
        teamName="Houston"
        team={noMarkerProfile.team}
        predictions={noMarkerProfile.predictions}
        onBack={() => undefined}
      />
    );
    expect(noMarkerMarkup).toContain('Feed-designated home/closer team: Not specified');
  });

  it('handles absent optional sub-models and a team missing after refresh', () => {
    const team = dataset.teams.find((candidate) => candidate.team === 'Georgia');
    expect(team).toBeDefined();
    const noOptionalModel = { ...team!, strongRecent: undefined };
    const markup = renderToStaticMarkup(
      <TeamProfile
        teamName={noOptionalModel.team}
        team={noOptionalModel}
        predictions={[]}
        onBack={() => undefined}
      />
    );
    const missing = getTeamProfileData('Removed Team', dataset.teams, dataset.predictions);
    const missingMarkup = renderToStaticMarkup(
      <TeamProfile
        teamName="Removed Team"
        team={missing.team}
        predictions={missing.predictions}
        onBack={() => undefined}
      />
    );

    expect(markup).not.toContain('Strong Recent');
    expect(markup).toContain('No standard projected games are available for Georgia.');
    expect(missingMarkup).toContain('Removed Team profile unavailable');
    expect(missingMarkup).toContain('no longer present in the current ratings data');
  });

  it('renders accessible team-profile buttons in the ratings table', () => {
    const team = dataset.teams.find((candidate) => candidate.team === 'Georgia');
    expect(team).toBeDefined();
    const markup = renderToStaticMarkup(
      <RatingsTable
        teams={[team!]}
        sortBy="rank"
        sortOrder="asc"
        onSort={() => undefined}
        showSubModels={false}
        favorites={[]}
        onToggleFavorite={() => undefined}
        onSelectTeam={() => undefined}
      />
    );

    expect(markup).toContain('aria-label="View Georgia team profile"');
    expect(markup).toContain('<button');
  });
});
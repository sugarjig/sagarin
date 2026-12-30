import React from 'react';
import { TeamRating } from '../../shared/types.js';

interface TeamComparisonProps {
  teams: TeamRating[];
  firstTeamName: string | null;
  secondTeamName: string | null;
  onFirstTeamChange: (teamName: string | null) => void;
  onSecondTeamChange: (teamName: string | null) => void;
}

const getComparisonValue = (team: TeamRating | undefined, teamName: string | null, metric: string) => {
  if (!teamName) return 'Select a team';
  if (!team) return `${teamName} unavailable`;

  switch (metric) {
    case 'rating':
      return team.rating.toFixed(2);
    case 'rank':
      return `#${team.rank}`;
    case 'record':
      return `${team.wins}-${team.losses}`;
    case 'scheduleRating':
      return team.scheduleRating.toFixed(2);
    case 'scheduleRank':
      return `#${team.scheduleRank}`;
    case 'vsTop10':
      return `${team.vsTop10Wins}-${team.vsTop10Losses}`;
    case 'vsTop30':
      return `${team.vsTop30Wins}-${team.vsTop30Losses}`;
    case 'predictor':
      return `${team.predictor.rating.toFixed(2)} (rank #${team.predictor.rank})`;
    case 'goldenMean':
      return `${team.goldenMean.rating.toFixed(2)} (rank #${team.goldenMean.rank})`;
    case 'recent':
      return `${team.recent.rating.toFixed(2)} (rank #${team.recent.rank})`;
    case 'strongRecent':
      return team.strongRecent
        ? `${team.strongRecent.rating.toFixed(2)} (rank #${team.strongRecent.rank})`
        : 'Unavailable';
    default:
      return 'Unavailable';
  }
};

export const TeamComparison: React.FC<TeamComparisonProps> = ({
  teams,
  firstTeamName,
  secondTeamName,
  onFirstTeamChange,
  onSecondTeamChange,
}) => {
  const ratedTeams = teams
    .filter((team) => team.team !== '***UNRATED***')
    .sort((a, b) => a.team.localeCompare(b.team));
  const firstTeam = teams.find((team) => team.team === firstTeamName);
  const secondTeam = teams.find((team) => team.team === secondTeamName);
  const metrics = [
    { label: 'Overall rating', key: 'rating' },
    { label: 'National rank', key: 'rank' },
    { label: 'Record', key: 'record' },
    { label: 'Schedule strength', key: 'scheduleRating' },
    { label: 'Schedule strength rank', key: 'scheduleRank' },
    { label: 'Record vs. Top 10', key: 'vsTop10' },
    { label: 'Record vs. Top 30', key: 'vsTop30' },
    { label: 'Predictor', key: 'predictor' },
    { label: 'Golden Mean', key: 'goldenMean' },
    { label: 'Recent', key: 'recent' },
    { label: 'Strong Recent', key: 'strongRecent' },
  ];

  const renderTeamOptions = (selectedName: string | null, otherName: string | null) => (
    <>
      <option value="">Select a team</option>
      {selectedName && !ratedTeams.some((team) => team.team === selectedName) && (
        <option value={selectedName} disabled>
          {selectedName} (no longer available)
        </option>
      )}
      {ratedTeams.map((team) => (
        <option key={team.team} value={team.team} disabled={team.team === otherName}>
          {team.team}
        </option>
      ))}
    </>
  );

  const handleFirstTeamChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const teamName = event.target.value || null;
    if (teamName && teamName === secondTeamName) return;
    onFirstTeamChange(teamName);
  };

  const handleSecondTeamChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const teamName = event.target.value || null;
    if (teamName && teamName === firstTeamName) return;
    onSecondTeamChange(teamName);
  };

  return (
    <section className="space-y-5" aria-labelledby="team-comparison-title">
      <div>
        <h2 id="team-comparison-title" className="text-xl font-bold text-white">
          Head-to-head comparison
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Compare ratings, records, schedule strength, and sub-models for two teams.
        </p>
      </div>

      {ratedTeams.length < 2 && (
        <p className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-200" role="status">
          {ratedTeams.length === 0
            ? 'No rated teams are currently available for comparison.'
            : 'Only one rated team is currently available. At least two rated teams are needed for a head-to-head comparison.'}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="space-y-2 text-sm font-medium text-slate-300">
          <span>First team</span>
          <select
            aria-label="First team"
            value={firstTeamName || ''}
            onChange={handleFirstTeamChange}
            disabled={ratedTeams.length === 0}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            {renderTeamOptions(firstTeamName, secondTeamName)}
          </select>
        </label>
        <label className="space-y-2 text-sm font-medium text-slate-300">
          <span>Second team</span>
          <select
            aria-label="Second team"
            value={secondTeamName || ''}
            onChange={handleSecondTeamChange}
            disabled={ratedTeams.length === 0}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            {renderTeamOptions(secondTeamName, firstTeamName)}
          </select>
        </label>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900 shadow-xl">
        <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
          <caption className="sr-only">Head-to-head team comparison metrics</caption>
          <thead>
            <tr className="border-b border-slate-800 bg-slate-950/70">
              <th scope="col" className="w-1/3 px-4 py-3 font-semibold text-slate-400">Metric</th>
              <th scope="col" className="w-1/3 px-4 py-3 font-semibold text-amber-300">
                {firstTeam?.team || (firstTeamName ? `${firstTeamName} (unavailable)` : 'First team')}
              </th>
              <th scope="col" className="w-1/3 px-4 py-3 font-semibold text-sky-300">
                {secondTeam?.team || (secondTeamName ? `${secondTeamName} (unavailable)` : 'Second team')}
              </th>
            </tr>
          </thead>
          <tbody>
            {metrics.map((metric) => (
              <tr key={metric.key} className="border-b border-slate-800/80 last:border-0">
                <th scope="row" className="px-4 py-3 font-medium text-slate-300">{metric.label}</th>
                <td className="px-4 py-3 font-mono text-slate-100">
                  {getComparisonValue(firstTeam, firstTeamName, metric.key)}
                </td>
                <td className="px-4 py-3 font-mono text-slate-100">
                  {getComparisonValue(secondTeam, secondTeamName, metric.key)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
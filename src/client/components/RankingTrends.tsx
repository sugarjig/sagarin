import React, { useEffect, useMemo, useState } from 'react';
import { RankingSnapshot } from '../../shared/types.js';
import { fetchRankingSnapshots } from '../services/api.js';

interface TrendPoint {
  weekNumber: number;
  value: number;
}

interface TrendChartProps {
  label: string;
  teamName: string;
  points: TrendPoint[];
  unit: string;
  testId: string;
}

interface RankingTrendsProps {
  refreshKey?: number;
}

const chartWidth = 680;
const chartHeight = 250;
const chartPadding = { top: 20, right: 20, bottom: 38, left: 52 };

const getSegments = (points: TrendPoint[]): TrendPoint[][] => {
  const segments: TrendPoint[][] = [];
  points.forEach((point) => {
    const currentSegment = segments[segments.length - 1];
    if (!currentSegment || point.weekNumber !== currentSegment[currentSegment.length - 1].weekNumber + 1) {
      segments.push([point]);
    } else {
      currentSegment.push(point);
    }
  });
  return segments;
};

const TrendChart: React.FC<TrendChartProps> = ({ label, teamName, points, unit, testId }) => {
  const plotWidth = chartWidth - chartPadding.left - chartPadding.right;
  const plotHeight = chartHeight - chartPadding.top - chartPadding.bottom;
  const minWeek = Math.min(...points.map((point) => point.weekNumber));
  const maxWeek = Math.max(...points.map((point) => point.weekNumber));
  const minValue = Math.min(...points.map((point) => point.value));
  const maxValue = Math.max(...points.map((point) => point.value));
  const x = (weekNumber: number) => chartPadding.left + (maxWeek === minWeek
    ? plotWidth / 2
    : ((weekNumber - minWeek) / (maxWeek - minWeek)) * plotWidth);
  const y = (value: number) => chartPadding.top + (maxValue === minValue
    ? plotHeight / 2
    : ((unit === 'rank' ? value - minValue : maxValue - value) / (maxValue - minValue)) * plotHeight);
  const segments = getSegments(points);

  return (
    <section className="min-w-0 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <h3 className="mb-3 text-sm font-semibold text-slate-200">{label}</h3>
      <div className="overflow-x-auto">
        <svg
          className="block h-auto min-w-[680px] w-full overflow-visible"
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          role="img"
          aria-label={`${label} for ${teamName}, plotted by week`}
        >
          <title>{label} for {teamName}</title>
          <line
            x1={chartPadding.left}
            x2={chartWidth - chartPadding.right}
            y1={chartHeight - chartPadding.bottom}
            y2={chartHeight - chartPadding.bottom}
            stroke="#475569"
          />
          <line
            x1={chartPadding.left}
            x2={chartPadding.left}
            y1={chartPadding.top}
            y2={chartHeight - chartPadding.bottom}
            stroke="#475569"
          />
          {segments.map((segment, index) => segment.length > 1 && (
            <path
              key={`${segment[0].weekNumber}-${index}`}
              data-testid={testId}
              d={segment.map((point, pointIndex) => `${pointIndex === 0 ? 'M' : 'L'} ${x(point.weekNumber)} ${y(point.value)}`).join(' ')}
              fill="none"
              stroke="#fbbf24"
              strokeWidth="3"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
          {points.map((point) => (
            <g key={point.weekNumber}>
              <circle cx={x(point.weekNumber)} cy={y(point.value)} r="5" fill="#fbbf24">
                <title>Week {point.weekNumber}: {point.value.toFixed(2)} {unit}</title>
              </circle>
              <text x={x(point.weekNumber)} y={chartHeight - 12} fill="#94a3b8" textAnchor="middle" fontSize="12">
                W{point.weekNumber}
              </text>
            </g>
          ))}
          <text x={chartPadding.left - 10} y={chartPadding.top + 4} fill="#94a3b8" textAnchor="end" fontSize="12">
            {(unit === 'rank' ? minValue : maxValue).toFixed(unit === 'rank' ? 0 : 2)}
          </text>
          <text x={chartPadding.left - 10} y={chartHeight - chartPadding.bottom} fill="#94a3b8" textAnchor="end" fontSize="12">
            {(unit === 'rank' ? maxValue : minValue).toFixed(unit === 'rank' ? 0 : 2)}
          </text>
        </svg>
      </div>
    </section>
  );
};

export const RankingTrends: React.FC<RankingTrendsProps> = ({ refreshKey = 0 }) => {
  const [snapshots, setSnapshots] = useState<RankingSnapshot[]>([]);
  const [selectedSeason, setSelectedSeason] = useState<number | null>(null);
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchRankingSnapshots().then((history) => {
      if (active) setSnapshots(history);
    }).catch((fetchError: unknown) => {
      if (active) setError(fetchError instanceof Error ? fetchError.message : 'Failed to fetch ranking trends');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [retryCount, refreshKey]);

  const seasons = useMemo(
    () => [...new Set(snapshots.map((snapshot) => snapshot.seasonYear))].sort((a, b) => b - a),
    [snapshots]
  );
  const seasonYear = seasons.includes(selectedSeason ?? -1) ? selectedSeason! : seasons[0];
  const seasonSnapshots = useMemo(
    () => snapshots.filter((snapshot) => snapshot.seasonYear === seasonYear)
      .sort((a, b) => a.weekNumber - b.weekNumber),
    [snapshots, seasonYear]
  );
  const teamOptions = useMemo(() => {
    const latestSnapshot = seasonSnapshots[seasonSnapshots.length - 1];
    const latestTeams = latestSnapshot?.teams.map((team) => team.team) ?? [];
    const otherTeams = seasonSnapshots.flatMap((snapshot) => snapshot.teams.map((team) => team.team));
    return [...new Set([...latestTeams, ...otherTeams])];
  }, [seasonSnapshots]);
  const teamName = teamOptions.includes(selectedTeam ?? '') ? selectedTeam! : teamOptions[0];
  const teamPoints = seasonSnapshots.flatMap((snapshot) => {
    const team = snapshot.teams.find((entry) => entry.team === teamName);
    return team ? [{ weekNumber: snapshot.weekNumber, rank: team.rank, rating: team.rating }] : [];
  });

  return (
    <section className="space-y-5" aria-labelledby="ranking-trends-title">
      <div>
        <h2 id="ranking-trends-title" className="text-xl font-bold text-white">Ranking Trends</h2>
        <p className="mt-1 text-sm text-slate-400">Explore how a team’s Sagarin rank and rating change across recorded weeks.</p>
      </div>

      {loading ? (
        <p role="status" className="rounded-lg border border-slate-800 bg-slate-900/60 p-5 text-sm text-slate-300">Loading ranking history…</p>
      ) : error ? (
        <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-200">
          <p>Ranking history could not be loaded: {error}</p>
          <button
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
            className="mt-3 rounded-md bg-rose-400 px-3 py-1.5 font-semibold text-slate-950"
          >
            Retry
          </button>
        </div>
      ) : snapshots.length === 0 ? (
        <p role="status" className="rounded-lg border border-slate-800 bg-slate-900/60 p-5 text-sm text-slate-300">
          No weekly ranking snapshots have been recorded yet. History starts as the server fetches valid weekly ratings.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-400">
              Season
              <select
                aria-label="Season"
                value={seasonYear}
                onChange={(event) => {
                  setSelectedSeason(Number(event.target.value));
                  setSelectedTeam(null);
                }}
                className="min-w-32 rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                {seasons.map((season) => <option key={season} value={season}>{season}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-400">
              Team
              <select
                aria-label="Team"
                value={teamName}
                onChange={(event) => setSelectedTeam(event.target.value)}
                className="min-w-48 rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                {teamOptions.map((team) => <option key={team} value={team}>{team}</option>)}
              </select>
            </label>
          </div>

          {teamPoints.length === 0 ? (
            <p role="status" className="rounded-lg border border-slate-800 bg-slate-900/60 p-5 text-sm text-slate-300">
              No recorded ratings are available for this team in {seasonYear}.
            </p>
          ) : (
            <>
              {seasonSnapshots.length === 1 && (
                <p role="status" className="text-sm text-slate-400">Only one weekly snapshot is available for {seasonYear}; trends will appear as more weeks are collected.</p>
              )}
              <p className="text-xs text-slate-500">Lines break when a week is missing or the selected team has no rating in a recorded week.</p>
              <div className="grid gap-4 xl:grid-cols-2">
                <TrendChart
                  label="Overall rank (lower is better)"
                  teamName={teamName}
                  points={teamPoints.map(({ weekNumber, rank }) => ({ weekNumber, value: rank }))}
                  unit="rank"
                  testId="rank-segment"
                />
                <TrendChart
                  label="Sagarin rating"
                  teamName={teamName}
                  points={teamPoints.map(({ weekNumber, rating }) => ({ weekNumber, value: rating }))}
                  unit="rating points"
                  testId="rating-segment"
                />
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-left text-sm">
                  <caption className="bg-slate-900 px-4 py-3 text-left font-semibold text-slate-200">
                    {teamName} weekly rankings for {seasonYear}
                  </caption>
                  <thead className="bg-slate-900/80 text-xs uppercase tracking-wide text-slate-400">
                    <tr>
                      <th scope="col" className="px-4 py-3">Week</th>
                      <th scope="col" className="px-4 py-3">Through</th>
                      <th scope="col" className="px-4 py-3">Rank</th>
                      <th scope="col" className="px-4 py-3">Rating</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 bg-slate-950/40">
                    {seasonSnapshots.map((snapshot) => {
                      const team = snapshot.teams.find((entry) => entry.team === teamName);
                      return (
                        <tr key={snapshot.weekNumber}>
                          <th scope="row" className="px-4 py-3 font-medium text-slate-200">Week {snapshot.weekNumber}</th>
                          <td className="px-4 py-3 text-slate-400">{snapshot.throughDate || '—'}</td>
                          <td className="px-4 py-3 text-slate-300">{team ? `#${team.rank}` : 'No rating'}</td>
                          <td className="px-4 py-3 font-mono text-amber-300">{team ? team.rating.toFixed(2) : '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
};
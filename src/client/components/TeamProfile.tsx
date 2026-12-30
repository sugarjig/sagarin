import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { GamePrediction, TeamRating } from '../../shared/types.js';

interface TeamProfileProps {
  teamName: string;
  team: TeamRating | undefined;
  predictions: GamePrediction[];
  onBack: () => void;
  backLabel?: string;
}

export const getTeamProfileData = (
  teamName: string,
  teams: TeamRating[],
  predictions: GamePrediction[]
): { team: TeamRating | undefined; predictions: GamePrediction[] } => {
  const team = teams.find((candidate) => candidate.team === teamName);
  return {
    team,
    predictions: team
      ? predictions.filter(
          (game) => game.favoriteTeam === teamName || game.underdogTeam === teamName
        )
      : [],
  };
};

const getLocationLabel = (locationType: string) => {
  switch (locationType) {
    case 'N':
      return 'Neutral site';
    case 'C':
      return 'Closeby';
    case 'H':
      return 'Home';
    default:
      return locationType || 'Not specified';
  }
};

export const TeamProfile: React.FC<TeamProfileProps> = ({
  teamName,
  team,
  predictions,
  onBack,
  backLabel = 'Back to ratings',
}) => (
  <section className="space-y-4" aria-labelledby="team-profile-title">
    <button
      type="button"
      onClick={onBack}
      className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      {backLabel}
    </button>

    {!team ? (
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
        <h2 id="team-profile-title" className="text-xl font-bold text-white">
          {teamName} profile unavailable
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          This team is no longer present in the current ratings data.
        </p>
      </div>
    ) : (
      <>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-xl">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                {team.conference} · Division {team.division}
              </p>
              <h2 id="team-profile-title" className="mt-1 text-2xl font-bold text-white">
                {team.team}
              </h2>
            </div>
            <p className="font-mono text-sm text-slate-400">National rank #{team.rank}</p>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg bg-slate-950/70 p-3">
              <dt className="text-xs text-slate-500">Overall rating</dt>
              <dd className="mt-1 font-mono text-lg font-bold text-amber-300">
                {team.rating.toFixed(2)}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-950/70 p-3">
              <dt className="text-xs text-slate-500">Record</dt>
              <dd className="mt-1 font-mono text-lg font-bold text-white">
                {team.wins}-{team.losses}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-950/70 p-3">
              <dt className="text-xs text-slate-500">Schedule strength</dt>
              <dd className="mt-1 font-mono text-lg font-bold text-white">
                {team.scheduleRating.toFixed(2)} <span className="text-sm text-slate-500">(#{team.scheduleRank})</span>
              </dd>
            </div>
            <div className="rounded-lg bg-slate-950/70 p-3">
              <dt className="text-xs text-slate-500">vs. Top 10</dt>
              <dd className="mt-1 font-mono text-lg font-bold text-white">
                {team.vsTop10Wins}-{team.vsTop10Losses}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-950/70 p-3">
              <dt className="text-xs text-slate-500">vs. Top 30</dt>
              <dd className="mt-1 font-mono text-lg font-bold text-white">
                {team.vsTop30Wins}-{team.vsTop30Losses}
              </dd>
            </div>
          </dl>

          <div className="mt-5">
            <h3 className="text-sm font-semibold text-slate-200">Rating models</h3>
            <dl className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-800 p-3">
                <dt className="text-xs text-blue-300">Predictor</dt>
                <dd className="mt-1 font-mono text-sm text-white">
                  {team.predictor.rating.toFixed(2)} <span className="text-slate-500">(#{team.predictor.rank})</span>
                </dd>
              </div>
              <div className="rounded-lg border border-slate-800 p-3">
                <dt className="text-xs text-rose-300">Golden Mean</dt>
                <dd className="mt-1 font-mono text-sm text-white">
                  {team.goldenMean.rating.toFixed(2)} <span className="text-slate-500">(#{team.goldenMean.rank})</span>
                </dd>
              </div>
              <div className="rounded-lg border border-slate-800 p-3">
                <dt className="text-xs text-emerald-300">Recent</dt>
                <dd className="mt-1 font-mono text-sm text-white">
                  {team.recent.rating.toFixed(2)} <span className="text-slate-500">(#{team.recent.rank})</span>
                </dd>
              </div>
              {team.strongRecent && (
                <div className="rounded-lg border border-slate-800 p-3">
                  <dt className="text-xs text-violet-300">Strong Recent</dt>
                  <dd className="mt-1 font-mono text-sm text-white">
                    {team.strongRecent.rating.toFixed(2)} <span className="text-slate-500">(#{team.strongRecent.rank})</span>
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>

        <section className="space-y-3" aria-labelledby="team-projections-title">
          <div>
            <h3 id="team-projections-title" className="text-lg font-bold text-white">
              Projected games
            </h3>
            <p className="text-xs text-slate-400">
              Standard feed projections. Location and the feed-designated home/closer marker are shown separately.
            </p>
          </div>
          {predictions.length === 0 ? (
            <p className="rounded-xl border border-slate-800 bg-slate-900 p-5 text-sm text-slate-400">
              No standard projected games are available for {team.team}.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {predictions.map((game) => {
                const feedHomeTeam = game.favoriteHome
                  ? game.favoriteTeam
                  : game.underdogHome
                    ? game.underdogTeam
                    : null;

                return (
                  <article
                    key={`${game.gameIndex}-${game.favoriteTeam}-${game.underdogTeam}`}
                    className="rounded-xl border border-slate-800 bg-slate-900 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-semibold text-white">
                        {game.favoriteTeam} vs. {game.underdogTeam}
                      </h4>
                      <span className="rounded bg-slate-800 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-300">
                        {getLocationLabel(game.locationType)}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-400">
                      Feed-designated home/closer team: {feedHomeTeam || 'Not specified'}
                    </p>
                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
                      <div>
                        <dt className="text-slate-500">{game.favoriteTeam} spread</dt>
                        <dd className="mt-0.5 font-mono font-semibold text-amber-300">
                          Favorite -{game.ratingSpread.toFixed(2)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">{game.favoriteTeam} win probability</dt>
                        <dd className="mt-0.5 font-mono font-semibold text-emerald-300">
                          {game.winProbability}%
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Projected total</dt>
                        <dd className="mt-0.5 font-mono font-semibold text-sky-300">
                          {game.projectedTotalScore.toFixed(2)}
                        </dd>
                      </div>
                    </dl>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </>
    )}
  </section>
);
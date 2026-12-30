import React from 'react';
import {
  EigenvectorPrediction,
  GamePrediction,
  TeamRating,
} from '../../shared/types.js';
import { PredictionsTable } from './PredictionsTable.js';

interface WatchlistProps {
  favorites: string[];
  teams: TeamRating[];
  predictions: GamePrediction[];
  experimentalPredictions: GamePrediction[];
  eigenvectorPredictions: EigenvectorPrediction[];
  onToggleFavorite: (teamName: string) => void;
  onSelectTeam: (teamName: string) => void;
}

export const Watchlist: React.FC<WatchlistProps> = ({
  favorites,
  teams,
  predictions,
  experimentalPredictions,
  eigenvectorPredictions,
  onToggleFavorite,
  onSelectTeam,
}) => {
  const favoriteNames = new Set(favorites);
  const favoritePredictions = predictions.filter(
    (game) => favoriteNames.has(game.favoriteTeam) || favoriteNames.has(game.underdogTeam)
  );
  const favoriteExperimentalPredictions = experimentalPredictions.filter(
    (game) => favoriteNames.has(game.favoriteTeam) || favoriteNames.has(game.underdogTeam)
  );
  const favoriteEigenvectorPredictions = eigenvectorPredictions.filter(
    (game) => favoriteNames.has(game.favoriteTeam) || favoriteNames.has(game.underdogTeam)
  );

  return (
    <section className="space-y-5" aria-labelledby="watchlist-title">
      <div>
        <h2 id="watchlist-title" className="text-xl font-bold text-white">Your Watchlist</h2>
        <p className="mt-1 text-sm text-slate-400">
          Saved teams, current ratings, and their upcoming projected matchups.
        </p>
      </div>

      {favorites.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
          No favorite teams yet. Pin a team from the Team Leaderboard to add it here.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {favorites.map((teamName) => {
            const team = teams.find((candidate) => candidate.team === teamName);

            return (
              <article key={teamName} className="rounded-xl border border-slate-800 bg-slate-900 p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <button
                      type="button"
                      aria-label={`View ${teamName} team profile`}
                      onClick={() => onSelectTeam(teamName)}
                      className="text-left text-base font-bold text-white hover:text-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm"
                    >
                      {teamName}
                    </button>
                    {team ? (
                      <p className="mt-1 text-xs text-slate-400">{team.conference} · Division {team.division}</p>
                    ) : (
                      <p className="mt-1 text-xs text-amber-300">{teamName} no longer has a current rating.</p>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${teamName} from favorites`}
                    onClick={() => onToggleFavorite(teamName)}
                    className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-rose-500/50 hover:text-rose-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    Remove
                  </button>
                </div>
                {team && (
                  <dl className="mt-4 grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-lg bg-slate-950/70 p-2">
                      <dt className="text-slate-500">Rank</dt>
                      <dd className="mt-1 font-mono font-bold text-amber-300">#{team.rank}</dd>
                    </div>
                    <div className="rounded-lg bg-slate-950/70 p-2">
                      <dt className="text-slate-500">Rating</dt>
                      <dd className="mt-1 font-mono font-bold text-white">{team.rating.toFixed(2)}</dd>
                    </div>
                    <div className="rounded-lg bg-slate-950/70 p-2">
                      <dt className="text-slate-500">Record</dt>
                      <dd className="mt-1 font-mono font-bold text-white">{team.wins}-{team.losses}</dd>
                    </div>
                  </dl>
                )}
              </article>
            );
          })}
        </div>
      )}

      <PredictionsTable
        predictions={favoritePredictions}
        experimentalPredictions={favoriteExperimentalPredictions}
        eigenvectorPredictions={favoriteEigenvectorPredictions}
        emptyMessage="No upcoming games match your favorites."
      />
    </section>
  );
};
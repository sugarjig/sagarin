import React, { useState } from 'react';
import { GamePrediction, EigenvectorPrediction } from '../../shared/types.js';
import { Sparkles, Search, Home } from 'lucide-react';

interface PredictionsTableProps {
  predictions: GamePrediction[];
  experimentalPredictions: GamePrediction[];
  eigenvectorPredictions: EigenvectorPrediction[];
  emptyMessage?: string;
}

export const PredictionsTable: React.FC<PredictionsTableProps> = ({
  predictions,
  experimentalPredictions,
  eigenvectorPredictions,
  emptyMessage = 'No games match this team filter.',
}) => {
  const [modelType, setModelType] = useState<'standard' | 'experimental' | 'eigenvector'>('standard');
  const [search, setSearch] = useState('');

  const filterGames = <T extends { favoriteTeam: string; underdogTeam: string }>(games: T[]): T[] => {
    if (!search.trim()) return games;
    const q = search.toLowerCase();
    return games.filter(
      (g) => g.favoriteTeam.toLowerCase().includes(q) || g.underdogTeam.toLowerCase().includes(q)
    );
  };

  const filteredStandard = filterGames(predictions);
  const filteredExperimental = filterGames(experimentalPredictions);
  const filteredEigen = filterGames(eigenvectorPredictions);
  const currentEmptyMessage = search.trim() ? 'No games match your search.' : emptyMessage;

  return (
    <div className="space-y-4">
      {/* Model Selection Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">Upcoming Game Predictions & Spreads</h2>
            <p className="text-xs text-slate-400">
              Projected spreads, totals, moneylines, and multi-model consensus for weekly matchups.
            </p>
          </div>
        </div>

        {/* Model Selector Tabs */}
        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
          <button
            onClick={() => setModelType('standard')}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
              modelType === 'standard'
                ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Standard Models
          </button>
          <button
            onClick={() => setModelType('experimental')}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
              modelType === 'experimental'
                ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Home-Away Adjusted
          </button>
          <button
            onClick={() => setModelType('eigenvector')}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
              modelType === 'eigenvector'
                ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Eigenvector Analysis
          </button>
        </div>
      </div>

      {/* Search Input for Matchups */}
      <div className="relative max-w-md">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
          <Search className="w-4 h-4" />
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter matchup by team (e.g., Virginia Tech, Oregon)..."
          className="w-full pl-9 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
        />
      </div>

      {/* Standard / Experimental Table */}
      {(modelType === 'standard' || modelType === 'experimental') && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-800 text-sm">
              <thead className="bg-slate-950/80 sticky top-0 z-10 backdrop-blur-md">
                <tr>
                  <th className="px-3 py-3 text-left text-xs font-semibold text-slate-400">#</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold text-slate-400">Loc</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-amber-400">Favorite</th>
                  <th className="px-3 py-3 text-right text-xs font-semibold text-amber-400">Spread</th>
                  <th className="px-3 py-3 text-right text-xs font-semibold text-blue-400">Pred</th>
                  <th className="px-3 py-3 text-right text-xs font-semibold text-rose-400">Golden</th>
                  <th className="px-3 py-3 text-right text-xs font-semibold text-emerald-400">Recent</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400">Underdog</th>
                  <th className="px-3 py-3 text-right text-xs font-semibold text-slate-400">ML Odds</th>
                  <th className="px-3 py-3 text-right text-xs font-semibold text-emerald-400">Win %</th>
                  <th className="px-3 py-3 text-right text-xs font-semibold text-sky-400">Total Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 bg-slate-900 font-mono text-xs">
                {(modelType === 'standard' ? filteredStandard : filteredExperimental).length === 0 ? (
                  <tr>
                    <td colSpan={11} className="px-6 py-10 text-center font-sans text-sm text-slate-500">
                      {currentEmptyMessage}
                    </td>
                  </tr>
                ) : (modelType === 'standard' ? filteredStandard : filteredExperimental).map((game) => (
                  <tr key={`${game.gameIndex}-${game.favoriteTeam}`} className="hover:bg-slate-800/60 transition-colors">
                    <td className="px-3 py-3 text-slate-500">#{game.gameIndex}</td>
                    
                    <td className="px-3 py-3">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        game.locationType === 'N' ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20' :
                        game.locationType === 'C' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                        'bg-slate-800 text-slate-400'
                      }`}>
                        {game.locationType === 'N' ? 'NEUTRAL' : game.locationType === 'C' ? 'CLOSEBY' : 'HOME'}
                      </span>
                    </td>

                    {/* Favorite */}
                    <td className="px-4 py-3 font-sans font-bold text-white text-sm">
                      <div className="flex items-center gap-1.5">
                        {game.favoriteHome && <Home className="w-3.5 h-3.5 text-sky-400" />}
                        <span>{game.favoriteTeam}</span>
                      </div>
                    </td>

                    {/* Spreads */}
                    <td className="px-3 py-3 text-right font-bold text-amber-400 text-sm">
                      -{game.ratingSpread.toFixed(2)}
                    </td>
                    <td className="px-3 py-3 text-right text-blue-300">
                      -{game.predictorSpread.toFixed(2)}
                    </td>
                    <td className="px-3 py-3 text-right text-rose-300">
                      -{game.goldenMeanSpread.toFixed(2)}
                    </td>
                    <td className="px-3 py-3 text-right text-emerald-300">
                      -{game.recentSpread.toFixed(2)}
                    </td>

                    {/* Underdog */}
                    <td className="px-4 py-3 font-sans font-medium text-slate-300 text-sm">
                      <div className="flex items-center gap-1.5">
                        {game.underdogHome && <Home className="w-3.5 h-3.5 text-sky-400" />}
                        <span>{game.underdogTeam}</span>
                      </div>
                    </td>

                    {/* Moneyline & Win% */}
                    <td className="px-3 py-3 text-right text-slate-200">
                      -{game.moneyLine}
                    </td>
                    <td className="px-3 py-3 text-right font-bold text-emerald-400 text-sm">
                      {game.winProbability}%
                    </td>

                    {/* Total projected points */}
                    <td className="px-3 py-3 text-right font-bold text-sky-400">
                      {game.projectedTotalScore.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Eigenvector Table */}
      {modelType === 'eigenvector' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-800 text-sm">
              <thead className="bg-slate-950/80 sticky top-0 z-10 backdrop-blur-md">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400">#</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400">Location</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-amber-400">Eigen Favorite</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-amber-400">Eigen Spread</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-slate-300">Money Odds</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-emerald-400">Confidence %</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400">Eigen Underdog</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 bg-slate-900 font-mono text-xs">
                {filteredEigen.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-10 text-center font-sans text-sm text-slate-500">
                      {currentEmptyMessage}
                    </td>
                  </tr>
                ) : filteredEigen.map((game) => (
                  <tr key={`${game.gameIndex}-${game.favoriteTeam}`} className="hover:bg-slate-800/60 transition-colors">
                    <td className="px-4 py-3 text-slate-500">#{game.gameIndex}</td>
                    
                    <td className="px-4 py-3">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        game.locationType === 'N' ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20' :
                        game.locationType === 'C' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                        'bg-slate-800 text-slate-400'
                      }`}>
                        {game.locationType === 'N' ? 'NEUTRAL' : game.locationType === 'C' ? 'CLOSEBY' : 'HOME'}
                      </span>
                    </td>

                    <td className="px-4 py-3 font-sans font-bold text-white text-sm">
                      <div className="flex items-center gap-1.5">
                        {game.favoriteHome && <Home className="w-3.5 h-3.5 text-sky-400" />}
                        <span>{game.favoriteTeam}</span>
                      </div>
                    </td>

                    <td className="px-4 py-3 text-right font-bold text-amber-400 text-sm">
                      -{game.spread.toFixed(2)}
                    </td>

                    <td className="px-4 py-3 text-right text-slate-200">
                      {game.odds}
                    </td>

                    <td className="px-4 py-3 text-right font-bold text-emerald-400 text-sm">
                      {game.confidencePercent}%
                    </td>

                    <td className="px-4 py-3 font-sans font-medium text-slate-300 text-sm">
                      <div className="flex items-center gap-1.5">
                        {game.underdogHome && <Home className="w-3.5 h-3.5 text-sky-400" />}
                        <span>{game.underdogTeam}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

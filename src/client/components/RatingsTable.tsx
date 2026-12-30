import React from 'react';
import { TeamRating, SortField, SortOrder } from '../../shared/types.js';
import { ChevronUp, ChevronDown, ChevronsUpDown, ShieldAlert, Award, Star } from 'lucide-react';

interface RatingsTableProps {
  teams: TeamRating[];
  sortBy: SortField;
  sortOrder: SortOrder;
  onSort: (field: SortField) => void;
  showSubModels: boolean;
  favorites: string[];
  onToggleFavorite: (teamName: string) => void;
  onSelectTeam: (teamName: string) => void;
}

export const RatingsTable: React.FC<RatingsTableProps> = ({
  teams,
  sortBy,
  sortOrder,
  onSort,
  showSubModels,
  favorites,
  onToggleFavorite,
  onSelectTeam,
}) => {
  const renderSortIcon = (field: SortField) => {
    if (sortBy !== field) {
      return <ChevronsUpDown className="w-3.5 h-3.5 text-slate-600 group-hover:text-slate-400" />;
    }
    return sortOrder === 'asc' ? (
      <ChevronUp className="w-3.5 h-3.5 text-amber-400" />
    ) : (
      <ChevronDown className="w-3.5 h-3.5 text-amber-400" />
    );
  };

  const getHeaderClass = (field: SortField) => `
    px-3 py-3 text-left text-xs font-semibold tracking-wider cursor-pointer select-none group transition-colors
    ${sortBy === field ? 'text-amber-400 bg-slate-800/80' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'}
  `;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-800 text-sm">
          <thead className="bg-slate-950/80 sticky top-0 z-10 backdrop-blur-md">
            <tr>
              <th className={getHeaderClass('rank')} onClick={() => onSort('rank')}>
                <div className="flex items-center gap-1.5">
                  <span>#</span>
                  {renderSortIcon('rank')}
                </div>
              </th>

              <th className={getHeaderClass('team')} onClick={() => onSort('team')}>
                <div className="flex items-center gap-1.5">
                  <span>Team</span>
                  {renderSortIcon('team')}
                </div>
              </th>

              <th className={getHeaderClass('rating')} onClick={() => onSort('rating')}>
                <div className="flex items-center gap-1.5 justify-end">
                  <span>Rating</span>
                  {renderSortIcon('rating')}
                </div>
              </th>

              <th className={getHeaderClass('wins')} onClick={() => onSort('wins')}>
                <div className="flex items-center gap-1.5 justify-center">
                  <span>W-L</span>
                  {renderSortIcon('wins')}
                </div>
              </th>

              <th className={getHeaderClass('scheduleRating')} onClick={() => onSort('scheduleRating')}>
                <div className="flex items-center gap-1.5 justify-end">
                  <span>Sched (Rank)</span>
                  {renderSortIcon('scheduleRating')}
                </div>
              </th>

              <th className="px-3 py-3 text-center text-xs font-semibold text-slate-400">
                vs T10 / T30
              </th>

              {showSubModels && (
                <>
                  <th
                    className={getHeaderClass('predictorRating')}
                    onClick={() => onSort('predictorRating')}
                  >
                    <div className="flex items-center gap-1.5 justify-end">
                      <span className="text-blue-400">Predictor</span>
                      {renderSortIcon('predictorRating')}
                    </div>
                  </th>

                  <th
                    className={getHeaderClass('goldenMeanRating')}
                    onClick={() => onSort('goldenMeanRating')}
                  >
                    <div className="flex items-center gap-1.5 justify-end">
                      <span className="text-rose-400">Golden Mean</span>
                      {renderSortIcon('goldenMeanRating')}
                    </div>
                  </th>

                  <th
                    className={getHeaderClass('recentRating')}
                    onClick={() => onSort('recentRating')}
                  >
                    <div className="flex items-center gap-1.5 justify-end">
                      <span className="text-emerald-400">Recent</span>
                      {renderSortIcon('recentRating')}
                    </div>
                  </th>
                </>
              )}

              <th className={getHeaderClass('conference')} onClick={() => onSort('conference')}>
                <div className="flex items-center gap-1.5">
                  <span>Conference</span>
                  {renderSortIcon('conference')}
                </div>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-800/60 bg-slate-900">
            {teams.length === 0 ? (
              <tr>
                <td
                  colSpan={showSubModels ? 10 : 7}
                  className="px-6 py-12 text-center text-slate-500"
                >
                  <ShieldAlert className="w-8 h-8 mx-auto mb-2 text-slate-600" />
                  <p className="text-base font-medium">No teams match your search or filter.</p>
                  <p className="text-xs text-slate-600 mt-1">Try resetting the conference or division filters.</p>
                </td>
              </tr>
            ) : (
              teams.map((t) => {
                const isTop10 = t.rank <= 10;
                const isTop25 = t.rank <= 25;

                return (
                  <tr
                    key={`${t.rank}-${t.team}`}
                    className={`hover:bg-slate-800/70 transition-colors ${
                      isTop10
                        ? 'bg-amber-500/[0.03]'
                        : isTop25
                        ? 'bg-slate-800/20'
                        : ''
                    }`}
                  >
                    {/* Rank */}
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-mono">
                        {t.rank === 1 && <Award className="w-4 h-4 text-amber-400" />}
                        <span
                          className={`font-bold ${
                            isTop10
                              ? 'text-amber-400'
                              : isTop25
                              ? 'text-slate-200'
                              : 'text-slate-400'
                          }`}
                        >
                          {t.rank}
                        </span>
                      </div>
                    </td>

                    {/* Team Name */}
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={`View ${t.team} team profile`}
                          onClick={() => onSelectTeam(t.team)}
                          className="font-semibold text-white tracking-wide text-left hover:text-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm"
                        >
                          {t.team}
                        </button>
                        <button
                          type="button"
                          aria-label={`${favorites.includes(t.team) ? 'Remove' : 'Add'} ${t.team} from favorites`}
                          aria-pressed={favorites.includes(t.team)}
                          onClick={() => onToggleFavorite(t.team)}
                          className="rounded p-1 text-amber-400 hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                        >
                          <Star className="h-4 w-4" fill={favorites.includes(t.team) ? 'currentColor' : 'none'} aria-hidden="true" />
                        </button>
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-medium ${
                            t.division === 'A'
                              ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20'
                              : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          }`}
                        >
                          {t.division}
                        </span>
                      </div>
                    </td>

                    {/* Overall Rating */}
                    <td className="px-3 py-2.5 whitespace-nowrap text-right font-mono">
                      <span className="font-bold text-base text-amber-300">
                        {t.rating.toFixed(2)}
                      </span>
                    </td>

                    {/* W-L Record */}
                    <td className="px-3 py-2.5 whitespace-nowrap text-center font-mono text-slate-300">
                      <span className="font-semibold text-emerald-400">{t.wins}</span>
                      <span className="text-slate-500 px-1">-</span>
                      <span className="font-semibold text-rose-400">{t.losses}</span>
                    </td>

                    {/* Schedule Strength & Rank */}
                    <td className="px-3 py-2.5 whitespace-nowrap text-right font-mono">
                      <span className="text-slate-200">{t.scheduleRating.toFixed(2)}</span>
                      <span className="text-xs text-slate-500 ml-1.5">
                        (#{t.scheduleRank})
                      </span>
                    </td>

                    {/* vs Top 10 & 30 */}
                    <td className="px-3 py-2.5 whitespace-nowrap text-center font-mono text-xs text-slate-400">
                      <span>
                        {t.vsTop10Wins}-{t.vsTop10Losses}
                      </span>
                      <span className="text-slate-600 px-1.5">|</span>
                      <span>
                        {t.vsTop30Wins}-{t.vsTop30Losses}
                      </span>
                    </td>

                    {/* Sub Models */}
                    {showSubModels && (
                      <>
                        <td className="px-3 py-2.5 whitespace-nowrap text-right font-mono text-xs">
                          <span className="text-blue-300 font-semibold">
                            {t.predictor.rating.toFixed(2)}
                          </span>
                          <span className="text-slate-500 ml-1">(#{t.predictor.rank})</span>
                        </td>

                        <td className="px-3 py-2.5 whitespace-nowrap text-right font-mono text-xs">
                          <span className="text-rose-300 font-semibold">
                            {t.goldenMean.rating.toFixed(2)}
                          </span>
                          <span className="text-slate-500 ml-1">(#{t.goldenMean.rank})</span>
                        </td>

                        <td className="px-3 py-2.5 whitespace-nowrap text-right font-mono text-xs">
                          <span className="text-emerald-300 font-semibold">
                            {t.recent.rating.toFixed(2)}
                          </span>
                          <span className="text-slate-500 ml-1">(#{t.recent.rank})</span>
                        </td>
                      </>
                    )}

                    {/* Conference */}
                    <td className="px-3 py-2.5 whitespace-nowrap text-xs text-slate-300">
                      <span className="px-2 py-0.5 rounded bg-slate-800/80 border border-slate-700/60 font-medium">
                        {t.conference}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

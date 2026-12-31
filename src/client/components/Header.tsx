import React from 'react';
import { SagarinMetadata, CacheStatus } from '../../shared/types.js';
import { RefreshCw, Trophy, Calendar, Home, CheckCircle2, AlertCircle, Star, TrendingUp } from 'lucide-react';

interface HeaderProps {
  metadata: SagarinMetadata | null;
  cacheStatus: CacheStatus | null;
  activeTab: 'ratings' | 'conferences' | 'predictions' | 'comparison' | 'watchlist' | 'trends';
  onTabChange: (tab: 'ratings' | 'conferences' | 'predictions' | 'comparison' | 'watchlist' | 'trends') => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  totalTeams: number;
}

export const Header: React.FC<HeaderProps> = ({
  metadata,
  cacheStatus,
  activeTab,
  onTabChange,
  onRefresh,
  isRefreshing,
  totalTeams,
}) => {
  return (
    <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-30 shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Info Bar */}
        <div className="py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl shadow-md text-slate-950 font-bold">
              <Trophy className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                  SAGARIN <span className="text-amber-400 font-light">RATINGS</span>
                </h1>
                {metadata && (
                  <span className="px-2 py-0.5 text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-full">
                    {metadata.seasonYear} Week {metadata.weekNumber}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                Jeff Sagarin College Football Power Rankings & Matchup Projections
              </p>
            </div>
          </div>

          {/* Metadata badges & Refresh Action */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs">
            {metadata && (
              <>
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800/80 border border-slate-700/60 rounded-lg text-slate-300">
                  <Calendar className="w-3.5 h-3.5 text-amber-400" />
                  <span>{metadata.throughDate || 'Active Season'}</span>
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800/80 border border-slate-700/60 rounded-lg text-slate-300">
                  <Home className="w-3.5 h-3.5 text-sky-400" />
                  <span>Home Edge: <strong className="text-white font-mono">{metadata.homeAdvantage.toFixed(2)}</strong></span>
                </div>
              </>
            )}

            {cacheStatus && (
              <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-slate-800/80 border border-slate-700/60 rounded-lg text-slate-300">
                {cacheStatus.isCached ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                )}
                <span>Cached: {cacheStatus.lastFetchedAt ? new Date(cacheStatus.lastFetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Live'}</span>
              </div>
            )}

            <button
              onClick={onRefresh}
              disabled={isRefreshing}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                isRefreshing
                  ? 'bg-slate-800 text-slate-400 cursor-not-allowed'
                  : 'bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-semibold shadow-md shadow-amber-500/10'
              }`}
              title="Force re-fetch from Sagarin.com"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex space-x-1 border-t border-slate-800/80 pt-2 pb-1 overflow-x-auto no-scrollbar">
          <button
            onClick={() => onTabChange('ratings')}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'ratings'
                ? 'bg-slate-800 text-amber-400 border border-slate-700 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <span>Team Leaderboard</span>
            <span className={`text-xs px-1.5 py-0.2 rounded-full ${activeTab === 'ratings' ? 'bg-amber-400/20 text-amber-300' : 'bg-slate-800 text-slate-400'}`}>
              {totalTeams || 266}
            </span>
          </button>

          <button
            onClick={() => onTabChange('conferences')}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'conferences'
                ? 'bg-slate-800 text-amber-400 border border-slate-700 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <span>Conference Standings</span>
          </button>

          <button
            onClick={() => onTabChange('predictions')}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'predictions'
                ? 'bg-slate-800 text-amber-400 border border-slate-700 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <span>Matchup Predictions & Odds</span>
          </button>

          <button
            onClick={() => onTabChange('comparison')}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'comparison'
                ? 'bg-slate-800 text-amber-400 border border-slate-700 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <span>Head-to-Head</span>
          </button>

          <button
            onClick={() => onTabChange('watchlist')}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'watchlist'
                ? 'bg-slate-800 text-amber-400 border border-slate-700 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Star className="w-4 h-4" aria-hidden="true" />
            <span>Watchlist</span>
          </button>
          <button
            onClick={() => onTabChange('trends')}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'trends'
                ? 'bg-slate-800 text-amber-400 border border-slate-700 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <TrendingUp className="w-4 h-4" aria-hidden="true" />
            <span>Ranking Trends</span>
          </button>
        </div>
      </div>
    </header>
  );
};

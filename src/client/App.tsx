import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  SagarinDataset,
  CacheStatus,
  SortField,
  SortOrder,
} from '../shared/types.js';
import { fetchAllData, refreshRatings } from './services/api.js';
import { Header } from './components/Header.js';
import { StatCard } from './components/StatCard.js';
import { SearchFilterBar } from './components/SearchFilterBar.js';
import { RatingsTable } from './components/RatingsTable.js';
import { getTeamProfileData, TeamProfile } from './components/TeamProfile.js';
import { ConferencesTable } from './components/ConferencesTable.js';
import { PredictionsTable } from './components/PredictionsTable.js';
import { TeamComparison } from './components/TeamComparison.js';
import { Watchlist } from './components/Watchlist.js';
import { RankingTrends } from './components/RankingTrends.js';
import { Trophy, TrendingUp, Flame, Calendar, AlertTriangle, Loader2 } from 'lucide-react';

const FAVORITES_STORAGE_KEY = 'sagarin-favorites';

const parseFavorites = (storedFavorites: string | null): string[] => {
  if (!storedFavorites) return [];

  try {
    const parsedFavorites: unknown = JSON.parse(storedFavorites);
    return Array.isArray(parsedFavorites)
      ? [...new Set(parsedFavorites.filter((team): team is string => typeof team === 'string'))]
      : [];
  } catch {
    return [];
  }
};

const loadFavorites = (): string[] => {
  try {
    return parseFavorites(window.localStorage.getItem(FAVORITES_STORAGE_KEY));
  } catch {
    return [];
  }
};

const applyFavoriteChanges = (favorites: string[], changes: ReadonlyMap<string, boolean>): string[] => {
  let nextFavorites = [...favorites];
  changes.forEach((isFavorite, teamName) => {
    nextFavorites = isFavorite
      ? nextFavorites.includes(teamName) ? nextFavorites : [...nextFavorites, teamName]
      : nextFavorites.filter((favorite) => favorite !== teamName);
  });
  return nextFavorites;
};

export const App: React.FC = () => {
  const [dataset, setDataset] = useState<SagarinDataset | null>(null);
  const [cacheStatus, setCacheStatus] = useState<CacheStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [trendsRefreshKey, setTrendsRefreshKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // View state
  const [activeTab, setActiveTab] = useState<'ratings' | 'conferences' | 'predictions' | 'comparison' | 'watchlist' | 'trends'>('ratings');
  const [search, setSearch] = useState<string>('');
  const [selectedConference, setSelectedConference] = useState<string>('ALL');
  const [selectedDivision, setSelectedDivision] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<SortField>('rank');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [showSubModels, setShowSubModels] = useState<boolean>(false);
  const [selectedTeamName, setSelectedTeamName] = useState<string | null>(null);
  const [profileReturnTab, setProfileReturnTab] = useState<'ratings' | 'watchlist'>('ratings');
  const [favorites, setFavorites] = useState<string[]>(loadFavorites);
  const [favoriteStorageError, setFavoriteStorageError] = useState<boolean>(false);
  const pendingFavoriteChanges = useRef(new Map<string, boolean>());
  const [firstComparisonTeamName, setFirstComparisonTeamName] = useState<string | null>(null);
  const [secondComparisonTeamName, setSecondComparisonTeamName] = useState<string | null>(null);

  // Load initial data
  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchAllData();
      setDataset(res.dataset);
      setCacheStatus(res.cacheStatus);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to connect to the Sagarin ratings server');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== FAVORITES_STORAGE_KEY && event.key !== null) return;
      try {
        if (event.storageArea && event.storageArea !== window.localStorage) return;
      } catch {
        // Keep the event useful when storage is unavailable in this tab.
      }

      const storedFavorites = event.key === null ? [] : parseFavorites(event.newValue);
      const nextFavorites = applyFavoriteChanges(storedFavorites, pendingFavoriteChanges.current);
      if (pendingFavoriteChanges.current.size > 0) {
        try {
          window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(nextFavorites));
          pendingFavoriteChanges.current.clear();
          setFavoriteStorageError(false);
        } catch {
          setFavoriteStorageError(true);
        }
      } else {
        setFavoriteStorageError(false);
      }
      setFavorites(nextFavorites);
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const handleRefresh = async () => {
    try {
      setIsRefreshing(true);
      const res = await refreshRatings();
      setCacheStatus(res.cacheStatus);
      setTrendsRefreshKey((key) => key + 1);
      // Reload full data
      await loadData();
    } catch (err: any) {
      alert(`Refresh failed: ${err.message}`);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      // Default asc for ranks and team names, desc for ratings and wins
      if (
        field === 'rating' ||
        field === 'wins' ||
        field === 'scheduleRating' ||
        field === 'vsTop10Wins' ||
        field === 'vsTop30Wins' ||
        field === 'predictorRating' ||
        field === 'goldenMeanRating' ||
        field === 'recentRating'
      ) {
        setSortOrder('desc');
      } else {
        setSortOrder('asc');
      }
    }
  };

  const handleTabChange = (tab: 'ratings' | 'conferences' | 'predictions' | 'comparison' | 'watchlist' | 'trends') => {
    setActiveTab(tab);
    setSelectedTeamName(null);
  };

  const handleToggleFavorite = (teamName: string) => {
    const isFavorite = !favorites.includes(teamName);
    const localNextFavorites = applyFavoriteChanges(favorites, new Map([[teamName, isFavorite]]));
    setFavorites(localNextFavorites);

    try {
      const storedFavorites = parseFavorites(window.localStorage.getItem(FAVORITES_STORAGE_KEY));
      const reconciledFavorites = applyFavoriteChanges(storedFavorites, pendingFavoriteChanges.current);
      const nextFavorites = applyFavoriteChanges(reconciledFavorites, new Map([[teamName, isFavorite]]));
      window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(nextFavorites));
      pendingFavoriteChanges.current.clear();
      setFavorites(nextFavorites);
      setFavoriteStorageError(false);
    } catch {
      pendingFavoriteChanges.current.set(teamName, isFavorite);
      setFavorites(localNextFavorites);
      setFavoriteStorageError(true);
    }
  };

  const handleSelectTeam = (teamName: string, returnTab: 'ratings' | 'watchlist') => {
    setProfileReturnTab(returnTab);
    setSelectedTeamName(teamName);
    setActiveTab('ratings');
  };

  // Distinct conference names
  const conferencesList = useMemo(() => {
    if (!dataset?.teams) return [];
    const confSet = new Set<string>();
    dataset.teams.forEach((t) => {
      if (t.conference && t.conference !== '___UNRATED___') {
        confSet.add(t.conference);
      }
    });
    return Array.from(confSet).sort();
  }, [dataset]);

  // Filtered and sorted teams
  const filteredTeams = useMemo(() => {
    if (!dataset?.teams) return [];

    let result = dataset.teams.filter((t) => t.team !== '***UNRATED***');

    // Text search
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (t) =>
          t.team.toLowerCase().includes(q) ||
          t.conference.toLowerCase().includes(q)
      );
    }

    // Conference
    if (selectedConference !== 'ALL') {
      result = result.filter((t) => t.conference === selectedConference);
    }

    // Division
    if (selectedDivision !== 'ALL') {
      result = result.filter(
        (t) => t.division === selectedDivision || t.conferenceDivision === selectedDivision
      );
    }

    // Sorting
    const multiplier = sortOrder === 'desc' ? -1 : 1;
    return result.sort((a, b) => {
      let valA: any;
      let valB: any;

      switch (sortBy) {
        case 'rank':
          valA = a.rank;
          valB = b.rank;
          break;
        case 'team':
          valA = a.team.toLowerCase();
          valB = b.team.toLowerCase();
          break;
        case 'rating':
          valA = a.rating;
          valB = b.rating;
          break;
        case 'wins':
          valA = a.wins;
          valB = b.wins;
          break;
        case 'losses':
          valA = a.losses;
          valB = b.losses;
          break;
        case 'scheduleRating':
          valA = a.scheduleRating;
          valB = b.scheduleRating;
          break;
        case 'scheduleRank':
          valA = a.scheduleRank;
          valB = b.scheduleRank;
          break;
        case 'vsTop10Wins':
          valA = a.vsTop10Wins;
          valB = b.vsTop10Wins;
          break;
        case 'vsTop30Wins':
          valA = a.vsTop30Wins;
          valB = b.vsTop30Wins;
          break;
        case 'predictorRating':
          valA = a.predictor.rating;
          valB = b.predictor.rating;
          break;
        case 'predictorRank':
          valA = a.predictor.rank;
          valB = b.predictor.rank;
          break;
        case 'goldenMeanRating':
          valA = a.goldenMean.rating;
          valB = b.goldenMean.rating;
          break;
        case 'goldenMeanRank':
          valA = a.goldenMean.rank;
          valB = b.goldenMean.rank;
          break;
        case 'recentRating':
          valA = a.recent.rating;
          valB = b.recent.rating;
          break;
        case 'recentRank':
          valA = a.recent.rank;
          valB = b.recent.rank;
          break;
        case 'conference':
          valA = a.conference.toLowerCase();
          valB = b.conference.toLowerCase();
          break;
        default:
          valA = a.rank;
          valB = b.rank;
      }

      if (valA < valB) return -1 * multiplier;
      if (valA > valB) return 1 * multiplier;
      return 0;
    });
  }, [dataset, search, selectedConference, selectedDivision, sortBy, sortOrder]);

  // Highlight stats
  const topTeam = dataset?.teams?.[0];
  const topScheduleTeam = useMemo(() => {
    if (!dataset?.teams?.length) return null;
    return [...dataset.teams].sort((a, b) => b.scheduleRating - a.scheduleRating)[0];
  }, [dataset]);

  const topConference = dataset?.conferences?.[0];
  const teamProfile = selectedTeamName && dataset
    ? getTeamProfileData(selectedTeamName, dataset.teams, dataset.predictions)
    : null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-amber-500 selection:text-slate-950">
      {/* Top Header */}
      <Header
        metadata={dataset?.metadata || null}
        cacheStatus={cacheStatus}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
        totalTeams={dataset?.teams?.filter((t) => t.team !== '***UNRATED***').length || 0}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {favoriteStorageError && (
          <p role="alert" className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-300">
            Favorites could not be saved in this browser. They will remain available until you leave this page.
          </p>
        )}
        {activeTab === 'trends' ? (
          <RankingTrends refreshKey={trendsRefreshKey} />
        ) : loading ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-4">
            <Loader2 className="w-10 h-10 text-amber-500 animate-spin" />
            <p className="text-slate-400 font-medium text-sm">
              Loading Sagarin college football ratings feed...
            </p>
          </div>
        ) : error ? (
          <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-6 text-center space-y-3">
            <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto" />
            <h3 className="text-lg font-bold text-white">Failed to Load Ratings</h3>
            <p className="text-sm text-rose-300/80 max-w-md mx-auto">{error}</p>
            <button
              onClick={loadData}
              className="px-4 py-2 bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold rounded-lg text-xs"
            >
              Retry
            </button>
          </div>
        ) : dataset ? (
          <>
            {/* Quick Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                label="National #1 Team"
                value={topTeam?.team || 'Georgia'}
                subValue={topTeam ? `${topTeam.rating.toFixed(2)} rating` : undefined}
                badge="#1 Overall"
                icon={<Trophy className="w-5 h-5" />}
              />

              <StatCard
                label="Toughest Schedule"
                value={topScheduleTeam?.team || '-'}
                subValue={
                  topScheduleTeam
                    ? `${topScheduleTeam.scheduleRating.toFixed(2)} (#${topScheduleTeam.scheduleRank})`
                    : undefined
                }
                badge="#1 SOS"
                icon={<Flame className="w-5 h-5 text-orange-400" />}
              />

              <StatCard
                label="Top Ranked Conference"
                value={topConference?.name || 'SEC'}
                subValue={topConference ? `${topConference.centralMean.toFixed(2)} Central Mean` : undefined}
                badge="#1 Conf"
                icon={<TrendingUp className="w-5 h-5 text-emerald-400" />}
              />

              <StatCard
                label="Total Matchups Projected"
                value={dataset.predictions.length}
                subValue={`${dataset.eigenvectorPredictions.length} Eigenvectors`}
                badge="Predictions"
                icon={<Calendar className="w-5 h-5 text-sky-400" />}
              />
            </div>

            {/* Tab: Ratings Table */}
            {activeTab === 'ratings' && (
              teamProfile && selectedTeamName ? (
                <TeamProfile
                  teamName={selectedTeamName}
                  team={teamProfile.team}
                  predictions={teamProfile.predictions}
                  backLabel={profileReturnTab === 'watchlist' ? 'Back to watchlist' : 'Back to ratings'}
                  onBack={() => {
                    setSelectedTeamName(null);
                    setActiveTab(profileReturnTab);
                  }}
                />
              ) : (
                <div className="space-y-4">
                  <SearchFilterBar
                    search={search}
                    onSearchChange={setSearch}
                    selectedConference={selectedConference}
                    onConferenceChange={setSelectedConference}
                    conferences={conferencesList}
                    selectedDivision={selectedDivision}
                    onDivisionChange={setSelectedDivision}
                    showSubModels={showSubModels}
                    onToggleSubModels={() => setShowSubModels(!showSubModels)}
                    resultsCount={filteredTeams.length}
                  />

                  <RatingsTable
                    teams={filteredTeams}
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                    showSubModels={showSubModels}
                    favorites={favorites}
                    onToggleFavorite={handleToggleFavorite}
                    onSelectTeam={(teamName) => handleSelectTeam(teamName, 'ratings')}
                  />
                </div>
              )
            )}

            {/* Tab: Conference Standings */}
            {activeTab === 'conferences' && (
              <ConferencesTable
                conferences={dataset.conferences.filter((c) => c.name !== '___UNRATED___')}
              />
            )}

            {/* Tab: Matchup Predictions */}
            {activeTab === 'predictions' && (
              <PredictionsTable
                predictions={dataset.predictions}
                experimentalPredictions={dataset.experimentalPredictions}
                eigenvectorPredictions={dataset.eigenvectorPredictions}
              />
            )}

            {/* Tab: Head-to-Head Comparison */}
            {activeTab === 'comparison' && (
              <TeamComparison
                teams={dataset.teams}
                firstTeamName={firstComparisonTeamName}
                secondTeamName={secondComparisonTeamName}
                onFirstTeamChange={setFirstComparisonTeamName}
                onSecondTeamChange={setSecondComparisonTeamName}
              />
            )}

            {activeTab === 'watchlist' && (
              <Watchlist
                favorites={favorites}
                teams={dataset.teams}
                predictions={dataset.predictions}
                experimentalPredictions={dataset.experimentalPredictions}
                eigenvectorPredictions={dataset.eigenvectorPredictions}
                onToggleFavorite={handleToggleFavorite}
                onSelectTeam={(teamName) => handleSelectTeam(teamName, 'watchlist')}
              />
            )}

          </>
        ) : null}
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-900 bg-slate-950/80 py-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 space-y-2">
          <p>
            Data source: Jeff Sagarin College Football Ratings (
            <a
              href="https://sagarin.com/sports/cfsend.htm"
              target="_blank"
              rel="noreferrer"
              className="text-amber-400 hover:underline"
            >
              sagarin.com
            </a>
            ). All rights reserved by Jeff Sagarin.
          </p>
          <p className="text-[11px] text-slate-600">
            PREDICTOR (Score only) • GOLDEN MEAN (Score based) • RECENT (Weighted towards recent play) • WIN50% (Round-robin expectation)
          </p>
        </div>
      </footer>
    </div>
  );
};

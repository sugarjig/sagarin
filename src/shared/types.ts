export interface SubModelRank {
  rating: number;
  rank: number;
}

export interface TeamRating {
  rank: number;
  team: string;
  division: 'A' | 'AA' | string;
  rating: number;
  wins: number;
  losses: number;
  scheduleRating: number;
  scheduleRank: number;
  vsTop10Wins: number;
  vsTop10Losses: number;
  vsTop30Wins: number;
  vsTop30Losses: number;
  predictor: SubModelRank;
  goldenMean: SubModelRank;
  recent: SubModelRank;
  strongRecent?: SubModelRank;
  conference: string;
  conferenceDivision: string;
}

export interface ConferenceRanking {
  rank: number;
  name: string;
  division: string;
  centralMean: number;
  simpleAverage: number;
  win50: number;
  teamsCount?: number;
}

export interface GamePrediction {
  gameIndex: number;
  locationType: 'N' | 'C' | 'H' | string; // Neutral, Closeby, Home
  favoriteTeam: string;
  favoriteHome: boolean;
  underdogTeam: string;
  underdogHome: boolean;
  ratingSpread: number;
  predictorSpread: number;
  goldenMeanSpread: number;
  recentSpread: number;
  strongRecentSpread?: number;
  moneyLine: number;
  winProbability: number;
  projectedHomeScore: number;
  projectedAwayScore: number;
  projectedTotalScore: number;
  homeMargin: number;
}

export interface EigenvectorPrediction {
  gameIndex: number;
  locationType: string;
  favoriteTeam: string;
  favoriteHome: boolean;
  spread: number;
  odds: number;
  confidencePercent: number;
  underdogTeam: string;
  underdogHome: boolean;
}

export interface SagarinMetadata {
  seasonYear: number;
  throughDate: string;
  weekNumber: number;
  homeAdvantage: number;
  lastFetchedAt: string;
  totalTeamsRated: number;
}

export interface SagarinDataset {
  metadata: SagarinMetadata;
  teams: TeamRating[];
  conferences: ConferenceRanking[];
  predictions: GamePrediction[];
  experimentalPredictions: GamePrediction[];
  eigenvectorPredictions: EigenvectorPrediction[];
}

export interface RankingSnapshot {
  seasonYear: number;
  weekNumber: number;
  throughDate: string;
  fetchedAt: string;
  teams: Array<Pick<TeamRating, 'team' | 'rank' | 'rating'>>;
}

export interface RankingTrendsResponse {
  snapshots: RankingSnapshot[];
}

export interface CacheStatus {
  isCached: boolean;
  lastFetchedAt: string | null;
  cacheExpiresAt: string | null;
  ttlSeconds: number;
  metadata: SagarinMetadata | null;
}

export type SortField =
  | 'rank'
  | 'team'
  | 'rating'
  | 'wins'
  | 'losses'
  | 'scheduleRating'
  | 'scheduleRank'
  | 'vsTop10Wins'
  | 'vsTop30Wins'
  | 'predictorRating'
  | 'predictorRank'
  | 'goldenMeanRating'
  | 'goldenMeanRank'
  | 'recentRating'
  | 'recentRank'
  | 'conference';

export type SortOrder = 'asc' | 'desc';

export interface RatingsQueryParams {
  search?: string;
  conference?: string;
  division?: string;
  sortBy?: SortField;
  sortOrder?: SortOrder;
}

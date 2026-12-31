import {
  SagarinDataset,
  CacheStatus,
  RatingsQueryParams,
  TeamRating,
  ConferenceRanking,
  GamePrediction,
  EigenvectorPrediction,
  RankingTrendsResponse,
} from '../../shared/types.js';

const API_BASE = '/api';

export async function fetchRankingSnapshots(): Promise<RankingTrendsResponse['snapshots']> {
  const res = await fetch(`${API_BASE}/trends`);
  if (!res.ok) throw new Error('Failed to fetch ranking trends');
  const body: RankingTrendsResponse = await res.json();
  return body.snapshots;
}

export async function fetchStatus(): Promise<CacheStatus> {
  const res = await fetch(`${API_BASE}/status`);
  if (!res.ok) throw new Error('Failed to fetch status');
  return res.json();
}

export async function fetchAllData(): Promise<{
  dataset: SagarinDataset;
  fromCache: boolean;
  cacheStatus: CacheStatus;
}> {
  const res = await fetch(`${API_BASE}/all`);
  if (!res.ok) throw new Error('Failed to fetch ratings data');
  return res.json();
}

export async function fetchRatings(params: RatingsQueryParams = {}): Promise<{
  metadata: any;
  fromCache: boolean;
  total: number;
  teams: TeamRating[];
}> {
  const searchParams = new URLSearchParams();
  if (params.search) searchParams.set('search', params.search);
  if (params.conference) searchParams.set('conference', params.conference);
  if (params.division) searchParams.set('division', params.division);
  if (params.sortBy) searchParams.set('sortBy', params.sortBy);
  if (params.sortOrder) searchParams.set('sortOrder', params.sortOrder);

  const url = `${API_BASE}/ratings?${searchParams.toString()}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch ratings');
  return res.json();
}

export async function fetchConferences(): Promise<{
  metadata: any;
  fromCache: boolean;
  total: number;
  conferences: ConferenceRanking[];
}> {
  const res = await fetch(`${API_BASE}/conferences`);
  if (!res.ok) throw new Error('Failed to fetch conferences');
  return res.json();
}

export async function fetchPredictions(): Promise<{
  metadata: any;
  fromCache: boolean;
  predictions: GamePrediction[];
  experimentalPredictions: GamePrediction[];
  eigenvectorPredictions: EigenvectorPrediction[];
}> {
  const res = await fetch(`${API_BASE}/predictions`);
  if (!res.ok) throw new Error('Failed to fetch predictions');
  return res.json();
}

export async function refreshRatings(): Promise<{
  success: boolean;
  message: string;
  cacheStatus: CacheStatus;
}> {
  const res = await fetch(`${API_BASE}/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) throw new Error('Failed to refresh ratings from upstream feed');
  return res.json();
}

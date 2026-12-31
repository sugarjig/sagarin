import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import { SagarinDataset, CacheStatus, RankingSnapshot } from '../shared/types.js';
import { fetchSagarinRawHtml, FetchOptions } from './fetcher.js';
import { parseSagarinText } from './parser.js';
import { RankingSnapshotStore } from './snapshotStore.js';

export interface CacheOptions {
  cacheFilePath?: string;
  snapshotFilePath?: string;
  snapshotStore?: RankingSnapshotStore;
  ttlSeconds?: number;
  fetchOptions?: FetchOptions;
}

interface SerializedCache {
  cachedAt: string;
  expiresAt: string;
  ttlSeconds: number;
  dataset: SagarinDataset;
}

interface PendingSnapshot {
  dataset: SagarinDataset;
  fetchedAt: string;
}

export class CacheManager {
  private cacheFilePath: string;
  private ttlSeconds: number;
  private fetchOptions?: FetchOptions;
  private memoryCache: SerializedCache | null = null;
  private snapshotStore: RankingSnapshotStore;
  private historyReady: Promise<void> = Promise.resolve();
  private pendingSnapshots = new Map<string, PendingSnapshot>();
  private snapshotWriteQueue: Promise<void> = Promise.resolve();

  constructor(options: CacheOptions = {}) {
    this.cacheFilePath = options.cacheFilePath || path.resolve(process.cwd(), 'data/sagarin-cache.json');
    this.ttlSeconds = options.ttlSeconds ?? (24 * 60 * 60); // 24 hours default
    this.fetchOptions = options.fetchOptions;
    this.snapshotStore = options.snapshotStore ?? new RankingSnapshotStore(
      options.snapshotFilePath || path.resolve(path.dirname(this.cacheFilePath), 'ranking-snapshots.json')
    );

    // Load disk cache synchronously on init if available
    this.loadFromDiskSync();
    if (this.memoryCache) {
      this.historyReady = this.recordSnapshot(this.memoryCache.dataset, this.memoryCache.cachedAt);
    }
  }

  private loadFromDiskSync(): void {
    try {
      if (fsSync.existsSync(this.cacheFilePath)) {
        const raw = fsSync.readFileSync(this.cacheFilePath, 'utf-8');
        const parsed = JSON.parse(raw) as SerializedCache;
        if (parsed && parsed.dataset && parsed.cachedAt) {
          this.memoryCache = parsed;
        }
      }
    } catch (err) {
      console.warn('Failed to load initial cache from disk:', err);
    }
  }

  private async saveToDisk(cache: SerializedCache): Promise<void> {
    try {
      const dir = path.dirname(this.cacheFilePath);
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(this.cacheFilePath, JSON.stringify(cache, null, 2), 'utf-8');
    } catch (err) {
      console.error('Failed to write cache to disk:', err);
    }
  }

  private snapshotKey(dataset: SagarinDataset): string | null {
    const { seasonYear, weekNumber } = dataset?.metadata ?? {};
    if (!Number.isInteger(seasonYear) || seasonYear <= 0 || !Number.isInteger(weekNumber) || weekNumber <= 0) {
      return null;
    }
    return `${seasonYear}-${weekNumber}`;
  }

  private async recordSnapshot(dataset: SagarinDataset, fetchedAt: string): Promise<void> {
    const key = this.snapshotKey(dataset);
    if (key) {
      const current = this.pendingSnapshots.get(key);
      if (!current || Date.parse(current.fetchedAt) <= Date.parse(fetchedAt)) {
        this.pendingSnapshots.set(key, { dataset, fetchedAt });
      }
    }
    await this.retryPendingSnapshots();
  }

  private retryPendingSnapshots(): Promise<void> {
    const write = this.snapshotWriteQueue.then(async () => {
      for (const [key, snapshot] of this.pendingSnapshots) {
        try {
          await this.snapshotStore.upsert(snapshot.dataset, snapshot.fetchedAt);
          if (this.pendingSnapshots.get(key) === snapshot) this.pendingSnapshots.delete(key);
        } catch (error) {
          console.error('Failed to persist ranking snapshot:', error);
        }
      }
    });
    this.snapshotWriteQueue = write.catch(() => undefined);
    return write;
  }

  public async getRankingSnapshots(seasonYear?: number): Promise<RankingSnapshot[]> {
    await this.historyReady;
    await this.retryPendingSnapshots();
    return this.snapshotStore.getSnapshots(seasonYear);
  }

  public isCacheValid(): boolean {
    if (!this.memoryCache) return false;
    const expiresAt = new Date(this.memoryCache.expiresAt).getTime();
    return Date.now() < expiresAt;
  }

  public getCacheStatus(): CacheStatus {
    if (!this.memoryCache) {
      return {
        isCached: false,
        lastFetchedAt: null,
        cacheExpiresAt: null,
        ttlSeconds: this.ttlSeconds,
        metadata: null,
      };
    }

    return {
      isCached: this.isCacheValid(),
      lastFetchedAt: this.memoryCache.cachedAt,
      cacheExpiresAt: this.memoryCache.expiresAt,
      ttlSeconds: this.ttlSeconds,
      metadata: this.memoryCache.dataset.metadata || null,
    };
  }

  /**
   * Refreshes the cache by fetching fresh data from Sagarin upstream, parsing, and storing it.
   */
  public async refreshDataset(): Promise<{ dataset: SagarinDataset; cacheStatus: CacheStatus }> {
    const rawHtml = await fetchSagarinRawHtml(this.fetchOptions);
    const dataset = parseSagarinText(rawHtml);

    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.ttlSeconds * 1000);

    const serialized: SerializedCache = {
      cachedAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      ttlSeconds: this.ttlSeconds,
      dataset,
    };

    this.memoryCache = serialized;
    await this.saveToDisk(serialized);
    await this.recordSnapshot(dataset, serialized.cachedAt);

    return {
      dataset,
      cacheStatus: this.getCacheStatus(),
    };
  }

  /**
   * Retrieves dataset. If cached and valid and not forced, returns cached data.
   * Otherwise fetches fresh data with fallback to stale cache on network failure.
   */
  public async getDataset(forceRefresh = false): Promise<{ dataset: SagarinDataset; fromCache: boolean; cacheStatus: CacheStatus }> {
    if (!forceRefresh && this.isCacheValid() && this.memoryCache) {
      await this.retryPendingSnapshots();
      return {
        dataset: this.memoryCache.dataset,
        fromCache: true,
        cacheStatus: this.getCacheStatus(),
      };
    }

    try {
      const { dataset, cacheStatus } = await this.refreshDataset();
      return {
        dataset,
        fromCache: false,
        cacheStatus,
      };
    } catch (error) {
      // If refresh fails but we have stale cache, return stale cache gracefully
      if (this.memoryCache) {
        console.warn('Failed to fetch fresh Sagarin data, falling back to stale cache:', error);
        return {
          dataset: this.memoryCache.dataset,
          fromCache: true,
          cacheStatus: this.getCacheStatus(),
        };
      }
      throw error;
    }
  }

  /**
   * Injects parsed dataset directly (useful for tests or mocking).
   */
  public async setDataset(dataset: SagarinDataset): Promise<void> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.ttlSeconds * 1000);
    const serialized: SerializedCache = {
      cachedAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      ttlSeconds: this.ttlSeconds,
      dataset,
    };
    this.memoryCache = serialized;
    await this.saveToDisk(serialized);
  }
}

let defaultCacheManager: CacheManager | null = null;

export const getDefaultCacheManager = (): CacheManager => {
  if (!defaultCacheManager) defaultCacheManager = new CacheManager();
  return defaultCacheManager;
};

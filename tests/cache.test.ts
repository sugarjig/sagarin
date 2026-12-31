import { describe, it, expect, afterEach, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import { CacheManager } from '../src/server/cache.js';
import { parseSagarinText } from '../src/server/parser.js';
import { RankingSnapshotStore } from '../src/server/snapshotStore.js';

describe('CacheManager', () => {
  const testCachePath = path.resolve(__dirname, 'fixtures/test-cache.json');
  const testHistoryPath = path.resolve(__dirname, 'fixtures/test-ranking-snapshots.json');
  const sampleHtml = fs.readFileSync(path.resolve(__dirname, 'fixtures/sample-sagarin.htm'), 'utf-8');
  const sampleDataset = parseSagarinText(sampleHtml);

  afterEach(() => {
    if (fs.existsSync(testCachePath)) {
      fs.unlinkSync(testCachePath);
    }
    if (fs.existsSync(testHistoryPath)) fs.unlinkSync(testHistoryPath);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('manages dataset cache and detects expiration', async () => {
    const cacheManager = new CacheManager({
      cacheFilePath: testCachePath,
      ttlSeconds: 2, // 2 seconds TTL
    });

    expect(cacheManager.isCacheValid()).toBe(false);
    expect(cacheManager.getCacheStatus().isCached).toBe(false);

    await cacheManager.setDataset(sampleDataset);

    expect(cacheManager.isCacheValid()).toBe(true);
    expect(cacheManager.getCacheStatus().isCached).toBe(true);
    expect(cacheManager.getCacheStatus().lastFetchedAt).toBeDefined();

    // Verify cache file was written to disk
    expect(fs.existsSync(testCachePath)).toBe(true);

    // Read back through getDataset without network
    const cached = await cacheManager.getDataset(false);
    expect(cached.fromCache).toBe(true);
    expect(cached.dataset.teams.length).toBe(sampleDataset.teams.length);
  });

  it('records a successful fresh fetch as a weekly snapshot', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, text: async () => sampleHtml }));
    const cacheManager = new CacheManager({ cacheFilePath: testCachePath, snapshotFilePath: testHistoryPath });

    const result = await cacheManager.refreshDataset();
    const snapshots = await cacheManager.getRankingSnapshots();

    expect(snapshots).toHaveLength(1);
    expect(snapshots[0].seasonYear).toBe(sampleDataset.metadata.seasonYear);
    expect(snapshots[0].weekNumber).toBe(sampleDataset.metadata.weekNumber);
    expect(snapshots[0].fetchedAt).toBe(result.cacheStatus.lastFetchedAt);
  });

  it('seeds history from an existing cache timestamp without overwriting newer snapshots', async () => {
    const store = new RankingSnapshotStore(testHistoryPath);
    const newerDataset = {
      ...sampleDataset,
      teams: sampleDataset.teams.map((team) => team.team === 'Georgia' ? { ...team, rating: 120 } : team),
    };
    await store.upsert(newerDataset, '2026-12-30T12:00:00.000Z');
    await store.upsert({ ...sampleDataset, metadata: { ...sampleDataset.metadata, weekNumber: 17 } }, '2026-12-20T12:00:00.000Z');
    fs.writeFileSync(testCachePath, JSON.stringify({
      cachedAt: '2026-12-30T11:00:00.000Z',
      expiresAt: '2027-01-01T11:00:00.000Z',
      ttlSeconds: 86400,
      dataset: sampleDataset,
    }));

    const cacheManager = new CacheManager({ cacheFilePath: testCachePath, snapshotFilePath: testHistoryPath });
    const snapshots = await cacheManager.getRankingSnapshots();

    expect(snapshots).toHaveLength(2);
    expect(snapshots.find((snapshot) => snapshot.weekNumber === 18)?.fetchedAt).toBe('2026-12-30T12:00:00.000Z');
    expect(snapshots.find((snapshot) => snapshot.weekNumber === 18)?.teams.find((team) => team.team === 'Georgia')?.rating).toBe(120);
    expect(snapshots.some((snapshot) => snapshot.weekNumber === 17)).toBe(true);
  });

  it('does not record a snapshot when a refresh fails and stale cache is served', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('upstream unavailable')));
    const cacheManager = new CacheManager({
      cacheFilePath: testCachePath,
      snapshotFilePath: testHistoryPath,
      ttlSeconds: 0,
    });
    await cacheManager.setDataset(sampleDataset);

    const result = await cacheManager.getDataset();

    expect(result.fromCache).toBe(true);
    expect(result.dataset.teams).toHaveLength(sampleDataset.teams.length);
    expect(await cacheManager.getRankingSnapshots()).toEqual([]);
  });

  it('continues serving a fresh dataset when snapshot persistence fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, text: async () => sampleHtml }));
    const store = new RankingSnapshotStore(testHistoryPath);
    vi.spyOn(store, 'upsert').mockRejectedValue(new Error('history disk unavailable'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const cacheManager = new CacheManager({ cacheFilePath: testCachePath, snapshotStore: store });

    const result = await cacheManager.refreshDataset();

    expect(result.dataset.teams).toHaveLength(sampleDataset.teams.length);
    expect(result.cacheStatus.isCached).toBe(true);
  });

  it('retries a failed snapshot write on a cache hit', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, text: async () => sampleHtml }));
    const store = {
      upsert: vi.fn().mockRejectedValueOnce(new Error('history disk unavailable')).mockResolvedValue(undefined),
      getSnapshots: vi.fn().mockResolvedValue([]),
    } as unknown as RankingSnapshotStore;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const cacheManager = new CacheManager({ cacheFilePath: testCachePath, snapshotStore: store });

    await cacheManager.refreshDataset();
    expect(store.upsert).toHaveBeenCalledOnce();

    const cached = await cacheManager.getDataset();

    expect(cached.fromCache).toBe(true);
    expect(store.upsert).toHaveBeenCalledTimes(2);
    expect(store.upsert.mock.calls[0]).toEqual(store.upsert.mock.calls[1]);
  });

  it('retries a failed snapshot write when ranking history is read', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, text: async () => sampleHtml }));
    const store = {
      upsert: vi.fn().mockRejectedValueOnce(new Error('history disk unavailable')).mockResolvedValue(undefined),
      getSnapshots: vi.fn().mockResolvedValue([]),
    } as unknown as RankingSnapshotStore;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const cacheManager = new CacheManager({ cacheFilePath: testCachePath, snapshotStore: store });

    await cacheManager.refreshDataset();
    expect(store.upsert).toHaveBeenCalledOnce();

    await cacheManager.getRankingSnapshots();

    expect(store.upsert).toHaveBeenCalledTimes(2);
    expect(store.getSnapshots).toHaveBeenCalledOnce();
  });

  it('keeps failed weeks pending when a later refresh records a different week', async () => {
    const secondWeekHtml = sampleHtml.replace('WEEK 18', 'WEEK 17');
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: true, text: async () => sampleHtml })
      .mockResolvedValueOnce({ ok: true, text: async () => secondWeekHtml }));
    const store = {
      upsert: vi.fn().mockRejectedValueOnce(new Error('history disk unavailable')).mockResolvedValue(undefined),
      getSnapshots: vi.fn().mockResolvedValue([]),
    } as unknown as RankingSnapshotStore;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const cacheManager = new CacheManager({ cacheFilePath: testCachePath, snapshotStore: store });

    await cacheManager.refreshDataset();
    await cacheManager.refreshDataset();

    expect(store.upsert.mock.calls.map(([dataset]) => dataset.metadata.weekNumber)).toEqual([18, 18, 17]);
  });

  it('serializes concurrent retries for the same pending week', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, text: async () => sampleHtml }));
    const store = {
      upsert: vi.fn().mockRejectedValueOnce(new Error('history disk unavailable')).mockResolvedValue(undefined),
      getSnapshots: vi.fn().mockResolvedValue([]),
    } as unknown as RankingSnapshotStore;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const cacheManager = new CacheManager({ cacheFilePath: testCachePath, snapshotStore: store });
    await cacheManager.refreshDataset();

    await Promise.all([cacheManager.getDataset(), cacheManager.getDataset()]);

    expect(store.upsert).toHaveBeenCalledTimes(2);
  });

  it('does not initialize the default cache manager during module import', async () => {
    const existsSync = vi.spyOn(fs, 'existsSync');
    vi.resetModules();

    await import('../src/server/cache.js');

    expect(existsSync).not.toHaveBeenCalledWith(path.resolve(process.cwd(), 'data/sagarin-cache.json'));
  });
});

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { createApp } from '../src/server/app.js';
import { CacheManager } from '../src/server/cache.js';
import { parseSagarinText } from '../src/server/parser.js';
import { RankingSnapshotStore } from '../src/server/snapshotStore.js';

describe('Sagarin REST API', () => {
  const testCachePath = path.resolve(__dirname, 'fixtures/api-test-cache.json');
  const testHistoryPath = path.resolve(__dirname, 'fixtures/api-test-ranking-snapshots.json');
  const sampleHtml = fs.readFileSync(path.resolve(__dirname, 'fixtures/sample-sagarin.htm'), 'utf-8');
  const sampleDataset = parseSagarinText(sampleHtml);

  let cacheManager: CacheManager;
  let app: any;

  beforeAll(async () => {
    if (fs.existsSync(testCachePath)) fs.unlinkSync(testCachePath);
    if (fs.existsSync(testHistoryPath)) fs.unlinkSync(testHistoryPath);
    const snapshotStore = new RankingSnapshotStore(testHistoryPath);
    await snapshotStore.upsert(sampleDataset, '2026-12-30T12:00:00.000Z');
    await snapshotStore.upsert({
      ...sampleDataset,
      metadata: { ...sampleDataset.metadata, seasonYear: 2025, weekNumber: 18 },
    }, '2025-12-30T12:00:00.000Z');
    cacheManager = new CacheManager({
      cacheFilePath: testCachePath,
      snapshotStore,
      ttlSeconds: 3600,
    });
    await cacheManager.setDataset(sampleDataset);
    app = createApp({ cacheManager });
  });

  afterAll(() => {
    if (fs.existsSync(testCachePath)) {
      fs.unlinkSync(testCachePath);
    }
    if (fs.existsSync(testHistoryPath)) fs.unlinkSync(testHistoryPath);
  });

  it('GET /api/status returns cache metadata and status', async () => {
    const res = await request(app).get('/api/status');
    expect(res.status).toBe(200);
    expect(res.body.isCached).toBe(true);
    expect(res.body.metadata.seasonYear).toBe(2026);
    expect(res.body.metadata.weekNumber).toBe(18);
  });

  it('GET /api/ratings returns list of teams', async () => {
    const res = await request(app).get('/api/ratings');
    expect(res.status).toBe(200);
    expect(res.body.total).toBeGreaterThanOrEqual(266);
    expect(Array.isArray(res.body.teams)).toBe(true);
    expect(res.body.teams[0].rank).toBe(1);
    expect(res.body.teams[0].team).toBe('Georgia');
  });

  it('GET /api/ratings?search=Ohio filters matching teams', async () => {
    const res = await request(app).get('/api/ratings?search=Ohio');
    expect(res.status).toBe(200);
    expect(res.body.teams.length).toBeGreaterThan(0);
    const names = res.body.teams.map((t: any) => t.team);
    expect(names.some((n: string) => n.includes('Ohio State'))).toBe(true);
  });

  it('GET /api/ratings?conference=BIG%20TEN filters by conference', async () => {
    const res = await request(app).get('/api/ratings?conference=BIG%20TEN');
    expect(res.status).toBe(200);
    expect(res.body.teams.length).toBe(18);
    res.body.teams.forEach((team: any) => {
      expect(team.conference).toBe('BIG TEN');
    });
  });

  it('GET /api/ratings?division=A filters FBS teams', async () => {
    const res = await request(app).get('/api/ratings?division=A');
    expect(res.status).toBe(200);
    expect(res.body.teams.length).toBeGreaterThan(100);
    res.body.teams.forEach((team: any) => {
      expect(team.division).toBe('A');
    });
  });

  it('GET /api/ratings?sortBy=predictorRating&sortOrder=desc sorts by predictor score', async () => {
    const res = await request(app).get('/api/ratings?sortBy=predictorRating&sortOrder=desc');
    expect(res.status).toBe(200);
    for (let i = 0; i < res.body.teams.length - 1; i++) {
      expect(res.body.teams[i].predictor.rating).toBeGreaterThanOrEqual(res.body.teams[i + 1].predictor.rating);
    }
  });

  it('GET /api/conferences returns conference standings', async () => {
    const res = await request(app).get('/api/conferences');
    expect(res.status).toBe(200);
    expect(res.body.total).toBeGreaterThanOrEqual(20);
    expect(res.body.conferences[0].rank).toBe(1);
    expect(res.body.conferences[0].name).toBe('SEC');
  });

  it('GET /api/predictions returns predictions and eigenvectors', async () => {
    const res = await request(app).get('/api/predictions');
    expect(res.status).toBe(200);
    expect(res.body.predictions.length).toBeGreaterThan(0);
    expect(res.body.experimentalPredictions.length).toBeGreaterThan(0);
    expect(res.body.eigenvectorPredictions.length).toBeGreaterThan(0);
  });

  it('GET /api/trends returns persisted snapshots and filters by season', async () => {
    const allSeasons = await request(app).get('/api/trends');
    expect(allSeasons.status).toBe(200);
    expect(allSeasons.body.snapshots.map((snapshot: any) => snapshot.seasonYear)).toEqual([2026, 2025]);
    expect(allSeasons.body.snapshots[0].teams[0]).toHaveProperty('rank');
    expect(allSeasons.body.snapshots[0].teams[0]).toHaveProperty('rating');

    const oneSeason = await request(app).get('/api/trends?seasonYear=2025');
    expect(oneSeason.status).toBe(200);
    expect(oneSeason.body.snapshots).toHaveLength(1);
    expect(oneSeason.body.snapshots[0].seasonYear).toBe(2025);
  });
});

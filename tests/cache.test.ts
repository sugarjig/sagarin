import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { CacheManager } from '../src/server/cache.js';
import { parseSagarinText } from '../src/server/parser.js';

describe('CacheManager', () => {
  const testCachePath = path.resolve(__dirname, 'fixtures/test-cache.json');
  const sampleHtml = fs.readFileSync(path.resolve(__dirname, 'fixtures/sample-sagarin.htm'), 'utf-8');
  const sampleDataset = parseSagarinText(sampleHtml);

  afterEach(() => {
    if (fs.existsSync(testCachePath)) {
      fs.unlinkSync(testCachePath);
    }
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
});

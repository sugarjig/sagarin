import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import fsPromises from 'fs/promises';
import path from 'path';
import { parseSagarinText } from '../src/server/parser.js';
import { RankingSnapshotStore } from '../src/server/snapshotStore.js';
import { SagarinDataset } from '../src/shared/types.js';

describe('RankingSnapshotStore', () => {
  let snapshotDirectory: string;
  let snapshotPath: string;
  const fixture = fs.readFileSync(path.resolve(__dirname, 'fixtures/sample-sagarin.htm'), 'utf-8');
  const sampleDataset = parseSagarinText(fixture);

  beforeEach(() => {
    snapshotDirectory = fs.mkdtempSync(path.resolve(__dirname, 'fixtures/ranking-snapshot-store-test-'));
    snapshotPath = path.join(snapshotDirectory, 'history.json');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(snapshotDirectory, { recursive: true, force: true });
  });

  const withWeek = (seasonYear: number, weekNumber: number, rating?: number): SagarinDataset => ({
    ...sampleDataset,
    metadata: { ...sampleDataset.metadata, seasonYear, weekNumber },
    teams: rating === undefined
      ? sampleDataset.teams
      : sampleDataset.teams.map((team) => team.team === 'Georgia' ? { ...team, rating } : team),
  });

  it('upserts by season and week, preserves the newest fetch and persists across restarts', async () => {
    const store = new RankingSnapshotStore(snapshotPath);
    await store.upsert(withWeek(2026, 1, 91), '2026-09-01T10:00:00.000Z');
    await store.upsert(withWeek(2026, 2, 92), '2026-09-08T10:00:00.000Z');
    await store.upsert(withWeek(2026, 1, 88), '2026-08-31T10:00:00.000Z');
    const afterOlderFetch = await store.getSnapshots(2026);
    expect(afterOlderFetch.find((snapshot) => snapshot.weekNumber === 1)?.teams.find((team) => team.team === 'Georgia')?.rating).toBe(91);
    expect(afterOlderFetch.find((snapshot) => snapshot.weekNumber === 1)?.fetchedAt).toBe('2026-09-01T10:00:00.000Z');
    await store.upsert(withWeek(2026, 1, 93), '2026-09-02T10:00:00.000Z');
    await store.upsert(withWeek(2025, 18, 90), '2025-12-20T10:00:00.000Z');

    const restoredStore = new RankingSnapshotStore(snapshotPath);
    const snapshots = await restoredStore.getSnapshots();
    expect(snapshots.map(({ seasonYear, weekNumber }) => [seasonYear, weekNumber])).toEqual([
      [2026, 1], [2026, 2], [2025, 18],
    ]);
    expect(snapshots[0].teams.find((team) => team.team === 'Georgia')?.rating).toBe(93);
    expect(snapshots[0].fetchedAt).toBe('2026-09-02T10:00:00.000Z');
    expect((await restoredStore.getSnapshots(2025)).map((snapshot) => snapshot.weekNumber)).toEqual([18]);
  });

  it('ignores invalid season/week metadata, invalid fetch times, and empty team lists', async () => {
    const store = new RankingSnapshotStore(snapshotPath);
    await store.upsert(withWeek(2026, 0), '2026-09-01T10:00:00.000Z');
    await store.upsert(withWeek(2026, 1), 'not-a-date');
    await store.upsert({ ...withWeek(2026, 2), teams: [] }, '2026-09-08T10:00:00.000Z');
    await store.upsert({
      ...withWeek(2026, 3),
      teams: [null, { team: '   ', rank: 1, rating: 100 }] as unknown as SagarinDataset['teams'],
    }, '2026-09-15T10:00:00.000Z');

    expect(await store.getSnapshots()).toEqual([]);
  });

  it('preserves unreadable history and blocks writes until it can be loaded', async () => {
    const damaged = '[{"seasonYear":2026';
    fs.writeFileSync(snapshotPath, damaged);
    const store = new RankingSnapshotStore(snapshotPath);

    await expect(store.upsert(withWeek(2026, 1), '2026-09-01T10:00:00.000Z')).rejects.toThrow('not valid JSON');
    expect(fs.readFileSync(snapshotPath, 'utf-8')).toBe(damaged);
    await expect(store.getSnapshots()).rejects.toThrow('not valid JSON');
  });

  it('does not rewrite structurally damaged snapshots', async () => {
    const damaged = JSON.stringify([{
      seasonYear: 2026,
      weekNumber: 1,
      throughDate: '',
      fetchedAt: '2026-09-01T10:00:00.000Z',
      teams: [{ team: 'Georgia', rank: 1, rating: 90 }, null],
    }]);
    fs.writeFileSync(snapshotPath, damaged);

    await expect(new RankingSnapshotStore(snapshotPath).upsert(withWeek(2026, 1), '2026-09-02T10:00:00.000Z'))
      .rejects.toThrow('invalid snapshot');
    expect(fs.readFileSync(snapshotPath, 'utf-8')).toBe(damaged);
  });

  it('does not report or suppress an update that failed to persist', async () => {
    const store = new RankingSnapshotStore(snapshotPath);
    await store.upsert(withWeek(2026, 1, 90), '2026-09-01T10:00:00.000Z');
    vi.spyOn(fsPromises, 'rename').mockRejectedValueOnce(new Error('disk error'));

    await expect(store.upsert(withWeek(2026, 1, 92), '2026-09-03T10:00:00.000Z')).rejects.toThrow('disk error');
    expect((await store.getSnapshots())[0].fetchedAt).toBe('2026-09-01T10:00:00.000Z');
    await store.upsert(withWeek(2026, 1, 91), '2026-09-02T10:00:00.000Z');

    expect((await new RankingSnapshotStore(snapshotPath).getSnapshots())[0].fetchedAt).toBe('2026-09-02T10:00:00.000Z');
  });

  it('does not treat a read error as an absent history file', async () => {
    fs.mkdirSync(snapshotPath);
    const store = new RankingSnapshotStore(snapshotPath);

    await expect(store.upsert(withWeek(2026, 1), '2026-09-01T10:00:00.000Z')).rejects.toThrow();
    expect(fs.statSync(snapshotPath).isDirectory()).toBe(true);
  });

  it('does not replace a complete weekly snapshot with an incomplete feed', async () => {
    const store = new RankingSnapshotStore(snapshotPath);
    await store.upsert(withWeek(2026, 1), '2026-09-01T10:00:00.000Z');
    const partial = {
      ...withWeek(2026, 1),
      teams: [sampleDataset.teams.find((team) => team.team === 'Georgia')!],
    };

    await expect(store.upsert(partial, '2026-09-02T10:00:00.000Z')).rejects.toThrow('incomplete');
    expect((await new RankingSnapshotStore(snapshotPath).getSnapshots())[0].teams).toHaveLength(
      sampleDataset.teams.filter((team) => team.team !== '***UNRATED***').length
    );
  });

  it.each([1, 26])('rejects a same-week feed missing %i previously saved teams', async (missingCount) => {
    const store = new RankingSnapshotStore(snapshotPath);
    const completeDataset = withWeek(2026, 1);
    await store.upsert(completeDataset, '2026-09-01T10:00:00.000Z');
    const partialDataset = {
      ...completeDataset,
      teams: completeDataset.teams.slice(missingCount),
    };

    await expect(store.upsert(partialDataset, '2026-09-02T10:00:00.000Z')).rejects.toThrow('incomplete');
    expect((await store.getSnapshots())[0].teams).toHaveLength(
      completeDataset.teams.filter((team) => team.team !== '***UNRATED***').length
    );
  });

  it('merges updates from independent store instances sharing a file', async () => {
    const first = new RankingSnapshotStore(snapshotPath);
    const second = new RankingSnapshotStore(snapshotPath);

    await Promise.all([
      first.upsert(withWeek(2026, 1), '2026-09-01T10:00:00.000Z'),
      second.upsert(withWeek(2026, 2), '2026-09-08T10:00:00.000Z'),
    ]);

    expect((await new RankingSnapshotStore(snapshotPath).getSnapshots()).map(({ weekNumber }) => weekNumber)).toEqual([1, 2]);
  });
});
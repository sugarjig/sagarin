import { randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { RankingSnapshot, SagarinDataset } from '../shared/types.js';

export class RankingSnapshotStore {
  private readonly filePath: string;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(filePath = path.resolve(process.cwd(), 'data/ranking-snapshots.json')) {
    this.filePath = filePath;
  }

  private key(seasonYear: number, weekNumber: number): string {
    return `${seasonYear}-${weekNumber}`;
  }

  private validateSnapshot(value: unknown): RankingSnapshot | null {
    if (!value || typeof value !== 'object') return null;
    const candidate = value as Partial<RankingSnapshot>;
    if (
      !Number.isInteger(candidate.seasonYear) || candidate.seasonYear! <= 0 ||
      !Number.isInteger(candidate.weekNumber) || candidate.weekNumber! <= 0 ||
      typeof candidate.fetchedAt !== 'string' || !Number.isFinite(Date.parse(candidate.fetchedAt)) ||
      !Array.isArray(candidate.teams)
    ) return null;

    const teams = candidate.teams;
    if (!teams.every((team) =>
      !!team && typeof team.team === 'string' && team.team.trim().length > 0 &&
      team.team.trim() !== '***UNRATED***' &&
      Number.isFinite(team.rank) && Number.isFinite(team.rating)
    ) || teams.length === 0) return null;

    return {
      seasonYear: candidate.seasonYear!,
      weekNumber: candidate.weekNumber!,
      throughDate: typeof candidate.throughDate === 'string' ? candidate.throughDate : '',
      fetchedAt: candidate.fetchedAt,
      teams: teams.map(({ team, rank, rating }) => ({ team: team.trim(), rank, rating })),
    };
  }

  private snapshotFromDataset(dataset: SagarinDataset, fetchedAt: string): RankingSnapshot | null {
    const metadata = dataset?.metadata;
    if (
      !metadata || !Number.isInteger(metadata.seasonYear) || metadata.seasonYear <= 0 ||
      !Number.isInteger(metadata.weekNumber) || metadata.weekNumber <= 0 ||
      !Number.isFinite(Date.parse(fetchedAt)) || !Array.isArray(dataset.teams)
    ) return null;

    const teams = dataset.teams
      .filter((team) => team && typeof team.team === 'string' && team.team.trim().length > 0 &&
        team.team.trim() !== '***UNRATED***' &&
        Number.isFinite(team.rank) && Number.isFinite(team.rating))
      .map(({ team, rank, rating }) => ({ team: team.trim(), rank, rating }));
    if (teams.length === 0) return null;

    const declaredTeamCount = metadata.totalTeamsRated;
    if (
      Number.isInteger(declaredTeamCount) && declaredTeamCount > 0 &&
      teams.length < Math.ceil(declaredTeamCount * 0.9)
    ) {
      throw new Error(`Ranking feed is incomplete: parsed ${teams.length} of ${declaredTeamCount} declared teams`);
    }

    return {
      seasonYear: metadata.seasonYear,
      weekNumber: metadata.weekNumber,
      throughDate: typeof metadata.throughDate === 'string' ? metadata.throughDate : '',
      fetchedAt,
      teams,
    };
  }

  private async readSnapshotsFromDisk(): Promise<Map<string, RankingSnapshot>> {
    let raw: string;
    try {
      raw = await fs.readFile(this.filePath, 'utf-8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return new Map();
      throw error;
    }

    let saved: unknown;
    try {
      saved = JSON.parse(raw) as unknown;
    } catch {
      throw new Error(`Ranking snapshot history at ${this.filePath} is not valid JSON`);
    }
    if (!Array.isArray(saved)) {
      throw new Error(`Ranking snapshot history at ${this.filePath} must be an array`);
    }

    const snapshots = new Map<string, RankingSnapshot>();
    for (const value of saved) {
      const snapshot = this.validateSnapshot(value);
      if (!snapshot) {
        throw new Error(`Ranking snapshot history at ${this.filePath} contains an invalid snapshot`);
      }
      const key = this.key(snapshot.seasonYear, snapshot.weekNumber);
      const current = snapshots.get(key);
      if (!current || Date.parse(current.fetchedAt) <= Date.parse(snapshot.fetchedAt)) {
        snapshots.set(key, snapshot);
      }
    }
    return snapshots;
  }

  private async withFileLock<T>(action: () => Promise<T>): Promise<T> {
    const directory = path.dirname(this.filePath);
    await fs.mkdir(directory, { recursive: true });
    const lockPath = `${this.filePath}.lock`;
    const deadline = Date.now() + 10_000;

    while (true) {
      try {
        await fs.mkdir(lockPath);
        break;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST' || Date.now() >= deadline) {
          throw new Error(`Could not acquire ranking snapshot lock at ${lockPath}`);
        }
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
    }

    try {
      return await action();
    } finally {
      await fs.rm(lockPath, { recursive: true, force: true });
    }
  }

  private isCompleteReplacement(previous: RankingSnapshot, next: RankingSnapshot): boolean {
    const previousTeams = new Set(previous.teams.map(({ team }) => team));
    const nextTeams = new Set(next.teams.map(({ team }) => team));
    return [...previousTeams].every((team) => nextTeams.has(team));
  }

  public async upsert(dataset: SagarinDataset, fetchedAt: string): Promise<void> {
    const snapshot = this.snapshotFromDataset(dataset, fetchedAt);
    if (!snapshot) return;

    const write = this.writeQueue.then(() => this.withFileLock(async () => {
      const snapshots = await this.readSnapshotsFromDisk();
      const key = this.key(snapshot.seasonYear, snapshot.weekNumber);
      const current = snapshots.get(key);
      if (current && Date.parse(current.fetchedAt) > Date.parse(snapshot.fetchedAt)) return;
      if (current && !this.isCompleteReplacement(current, snapshot)) {
        throw new Error(`Ranking feed is incomplete for season ${snapshot.seasonYear}, week ${snapshot.weekNumber}`);
      }

      snapshots.set(key, snapshot);
      const temporaryPath = `${this.filePath}.${process.pid}.${randomUUID()}.tmp`;
      try {
        await fs.writeFile(temporaryPath, JSON.stringify([...snapshots.values()], null, 2), 'utf-8');
        await fs.rename(temporaryPath, this.filePath);
      } catch (error) {
        await fs.unlink(temporaryPath).catch(() => undefined);
        throw error;
      }
    }));
    this.writeQueue = write.catch(() => undefined);
    await write;
  }

  public async getSnapshots(seasonYear?: number): Promise<RankingSnapshot[]> {
    await this.writeQueue;
    const snapshots = await this.readSnapshotsFromDisk();
    return [...snapshots.values()]
      .filter((snapshot) => seasonYear === undefined || snapshot.seasonYear === seasonYear)
      .sort((a, b) => b.seasonYear - a.seasonYear || a.weekNumber - b.weekNumber);
  }
}
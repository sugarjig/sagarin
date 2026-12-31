import { Router, Request, Response, NextFunction } from 'express';
import { CacheManager, getDefaultCacheManager } from './cache.js';
import { TeamRating, SortField, SortOrder } from '../shared/types.js';

export function createApiRouter(cacheManager: CacheManager = getDefaultCacheManager()): Router {
  const router = Router();

  /**
   * Helper to sort teams based on field and direction
   */
  function sortTeams(teams: TeamRating[], sortBy?: SortField, sortOrder: SortOrder = 'asc'): TeamRating[] {
    if (!sortBy) return teams;

    const multiplier = sortOrder === 'desc' ? -1 : 1;

    return [...teams].sort((a, b) => {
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
  }

  // GET /api/status - returns cache and metadata status
  router.get('/status', (_req: Request, res: Response) => {
    const status = cacheManager.getCacheStatus();
    res.json(status);
  });

  // GET /api/trends - returns persisted weekly team ranking snapshots
  router.get('/trends', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const seasonValue = typeof req.query.seasonYear === 'string' ? Number(req.query.seasonYear) : undefined;
      const seasonYear = Number.isInteger(seasonValue) && seasonValue! > 0 ? seasonValue : undefined;
      res.json({ snapshots: await cacheManager.getRankingSnapshots(seasonYear) });
    } catch (error) {
      next(error);
    }
  });

  // POST /api/refresh - forces fresh fetch and cache update
  router.post('/refresh', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const { cacheStatus } = await cacheManager.refreshDataset();
      res.json({
        success: true,
        message: 'Successfully refreshed Sagarin ratings from upstream feed',
        cacheStatus,
      });
    } catch (error: any) {
      next(error);
    }
  });

  // GET /api/ratings - returns team ratings with filtering & sorting
  router.get('/ratings', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { dataset, fromCache } = await cacheManager.getDataset();
      let teams = [...dataset.teams];

      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const conference = typeof req.query.conference === 'string' ? req.query.conference.trim().toLowerCase() : '';
      const division = typeof req.query.division === 'string' ? req.query.division.trim().toUpperCase() : '';
      const sortBy = req.query.sortBy as SortField | undefined;
      const sortOrder = (req.query.sortOrder === 'desc' ? 'desc' : 'asc') as SortOrder;

      // Filter by text search
      if (search) {
        teams = teams.filter(
          (t) =>
            t.team.toLowerCase().includes(search) ||
            t.conference.toLowerCase().includes(search)
        );
      }

      // Filter by conference
      if (conference && conference !== 'all') {
        teams = teams.filter((t) => t.conference.toLowerCase() === conference);
      }

      // Filter by division (A = FBS, AA = FCS)
      if (division && division !== 'ALL') {
        teams = teams.filter((t) => t.division === division || t.conferenceDivision === division);
      }

      // Sort
      if (sortBy) {
        teams = sortTeams(teams, sortBy, sortOrder);
      }

      res.json({
        metadata: dataset.metadata,
        fromCache,
        total: teams.length,
        teams,
      });
    } catch (error) {
      next(error);
    }
  });

  // GET /api/conferences - returns conference rankings
  router.get('/conferences', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const { dataset, fromCache } = await cacheManager.getDataset();
      res.json({
        metadata: dataset.metadata,
        fromCache,
        total: dataset.conferences.length,
        conferences: dataset.conferences,
      });
    } catch (error) {
      next(error);
    }
  });

  // GET /api/predictions - returns game predictions and eigenvector analysis
  router.get('/predictions', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const { dataset, fromCache } = await cacheManager.getDataset();
      res.json({
        metadata: dataset.metadata,
        fromCache,
        predictions: dataset.predictions,
        experimentalPredictions: dataset.experimentalPredictions,
        eigenvectorPredictions: dataset.eigenvectorPredictions,
      });
    } catch (error) {
      next(error);
    }
  });

  // GET /api/all - returns complete dataset
  router.get('/all', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const { dataset, fromCache, cacheStatus } = await cacheManager.getDataset();
      res.json({
        dataset,
        fromCache,
        cacheStatus,
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

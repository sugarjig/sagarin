import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { createApiRouter } from './routes.js';
import { CacheManager, getDefaultCacheManager } from './cache.js';

export interface AppOptions {
  cacheManager?: CacheManager;
  clientDistPath?: string;
}

export function createApp(options: AppOptions = {}): Express {
  const app = express();
  const cacheManager = options.cacheManager || getDefaultCacheManager();
  const clientDist = options.clientDistPath || path.resolve(process.cwd(), 'dist/client');

  // Middleware
  app.use(cors());
  app.use(express.json());

  // API Routes
  app.use('/api', createApiRouter(cacheManager));

  // Serve static client assets if built
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));

    // SPA fallback
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api')) {
        return next();
      }
      const indexPath = path.join(clientDist, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        next();
      }
    });
  }

  // Error handling middleware
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    console.error('API Error:', err);
    const status = err.status || 500;
    res.status(status).json({
      error: true,
      message: err.message || 'Internal server error',
    });
  });

  return app;
}

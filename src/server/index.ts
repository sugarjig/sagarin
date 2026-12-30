import { createApp } from './app.js';
import { defaultCacheManager } from './cache.js';

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const app = createApp({ cacheManager: defaultCacheManager });

app.listen(PORT, () => {
  console.log(`🚀 Sagarin Ratings Server running at http://localhost:${PORT}`);
  console.log(`📊 API endpoints available at http://localhost:${PORT}/api/`);
});

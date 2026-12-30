---
sessionId: session-261229-214640-v7qr
---

# Requirements

### Overview & Goals
Jeff Sagarin's college football ratings (published at `https://sagarin.com/sports/cfsend.htm`) provide widely respected power ratings, conference strength rankings, and weekly game predictions. However, the data is served as unformatted fixed-width plain text inside `<pre>` tags, making it difficult to search, filter by conference or division, sort by specific rating metrics (e.g. `PREDICTOR` vs `RECENT`), or inspect game matchup spreads.

The goal of this project is to build a modern, high-performance interface powered by TypeScript and Node.js that:
- Ingests and parses the raw Sagarin text feed into structured JSON data models.
- Caches the parsed data locally on disk with a configurable TTL (e.g., 24 hours) to avoid unnecessary scraping while providing on-demand refresh capabilities.
- Exposes a clean REST API for downstream consumers.
- Delivers a fast, responsive Single-Page Application (SPA) dashboard built with Vite and Tailwind CSS, featuring real-time search, multi-column sorting, conference filtering, and dedicated views for Team Ratings, Conference Rankings, and Matchup Predictions.

### Scope
- **In Scope**:
  - Scraping and parsing the complete Sagarin CFB feed:
    - 266-team ratings leaderboard with overall rating, W-L records, schedule strength & rank, top 10/top 30 records, and sub-models (`PREDICTOR`, `GOLDEN_MEAN`, `RECENT`, `STRONG_RECENT`).
    - Conference rankings (Central Mean, Simple Average, WIN50%).
    - Teams grouped by conference and division (FBS / FCS).
    - Matchup predictions (favorites, underdogs, spreads, totals, moneylines, home-away adjustments, and eigenvector analysis).
  - File-based JSON caching with configurable expiration TTL and forced refresh endpoint (`POST /api/refresh`).
  - REST API endpoints for programmatic access.
  - Interactive SPA dashboard with instant search, sorting, filtering, and tabbed section navigation.
- **Out of Scope**:
  - Scraping other sports (basketball, NFL) — architecture will keep the parser modular for future expansion, but only CFB will be implemented.
  - Historical database storage across multiple past seasons (will focus on the current active season feed with disk cache).

### User Stories
- **As a college football fan**, I want to search for my favorite team by name or filter by conference so that I can quickly view their national rating and schedule strength.
- **As a sports analytics enthusiast**, I want to sort teams by specific sub-models (`PREDICTOR`, `GOLDEN_MEAN`, `RECENT`) to compare how score-based vs momentum-weighted metrics rank top contenders.
- **As a bettor / analyst**, I want to view upcoming game matchup predictions, projected spreads, moneylines, and totals in a structured table so that I can evaluate upcoming games.
- **As an API consumer / developer**, I want to query structured REST endpoints (`/api/ratings`, `/api/conferences`, `/api/predictions`) to integrate Sagarin's data into other tools.
- **As an administrator**, I want to trigger an on-demand refresh via the UI or API when new weekly ratings are posted.

### Functional Requirements
- **Data Ingestion & Parsing**:
  - Robust regex-based tokenizer and parser that extracts tabular columns despite variations in spacing, negative signs, and tie ranks.
  - Extraction of page metadata (season year, week number, date of results, home field advantage).
- **Caching & Refresh**:
  - Persist parsed data to `data/sagarin-cache.json` with timestamp and TTL metadata.
  - Transparent cache hit on subsequent requests within TTL window.
  - Invalidate and re-fetch immediately on `POST /api/refresh` or when TTL expires.
- **REST API**:
  - `GET /api/ratings`: Returns team list with optional query parameters (`search`, `conference`, `division`, `sortBy`, `sortOrder`).
  - `GET /api/conferences`: Returns conference rankings and metrics.
  - `GET /api/predictions`: Returns upcoming game matchup projections and eigenvector data.
  - `GET /api/status`: Returns cache status, last fetched timestamp, and feed metadata.
  - `POST /api/refresh`: Forces re-scrape of upstream feed and updates cache.
- **Frontend Dashboard**:
  - **Team Leaderboard View**: Interactive table with sticky headers, search bar, conference dropdown filter, division toggles (All / FBS 'A' / FCS 'AA'), and ascending/descending sorting on all metric columns.
  - **Conference Rankings View**: Ranked conference list comparing central mean and WIN50% strength.
  - **Predictions View**: Searchable list of weekly games with favorite/underdog odds, predicted spreads, and projected total points.
  - **Header & Status Bar**: Displays current season week, last update time, and a manual "Refresh" button.

### Non-Functional Requirements
- **Performance**: Sub-10ms response times for cached API requests; instant (<50ms) client-side filtering and sorting.
- **Resilience**: Graceful error handling and fallback to stale cache if the upstream Sagarin website is temporarily unreachable.
- **Type Safety**: End-to-end TypeScript types shared between backend parser, REST API, and frontend components.

# Technical Design

### Current Implementation
The repository is currently an empty greenfield directory (`/Users/sam/Developer/sugarjig/sagarin`). The target data source is the live HTTP document at `https://sagarin.com/sports/cfsend.htm`, which delivers fixed-width formatted plain text enclosed within HTML `<pre>` tags.

### Key Decisions
- **Unified Node.js Service with Express**: We use a unified TypeScript application where Express provides the REST API and serves the production-built static frontend assets from `dist/client`. This simplifies local development and deployment into a single runtime container or process.
- **File-based JSON Cache**: Parsed data is serialized to `data/sagarin-cache.json` with a TTL header. This avoids database setup overhead while ensuring fast disk persistence and zero unnecessary outbound requests to `sagarin.com`.
- **Modular Multi-Pass Parser**: The parser uses specialized regular expressions for each distinct section (team rating rows, conference summaries, predictions, and eigenvectors) with explicit column offset handling to guarantee clean type coercion (strings to floats/integers).
- **Vite + React + Tailwind CSS Dashboard**: Vite produces an optimized, static client bundle. React provides declarative table rendering with client-side sorting and filtering for instantaneous user feedback across the 266 teams.

### Proposed Changes
- Establish project configuration: `package.json`, `tsconfig.json`, `vite.config.ts`, and `tailwind.config.js`.
- Implement shared data models in `src/shared/types.ts`.
- Implement `src/server/fetcher.ts` for HTTP data retrieval with timeouts and upstream error handling.
- Implement `src/server/parser.ts` to tokenize and parse raw fixed-width text lines into structured TypeScript objects.
- Implement `src/server/cache.ts` for file-backed JSON cache storage and invalidation logic.
- Implement `src/server/routes.ts` and `src/server/app.ts` for REST routing and static file serving.
- Implement the React dashboard under `src/client/` with modular components for Ratings, Conferences, Predictions, and Search/Filter controls.

### Data Models / Contracts
```typescript
// src/shared/types.ts

export interface SubModelRank {
  rating: number;
  rank: number;
}

export interface TeamRating {
  rank: number;
  team: string;
  division: 'A' | 'AA' | string;
  rating: number;
  wins: number;
  losses: number;
  scheduleRating: number;
  scheduleRank: number;
  vsTop10Wins: number;
  vsTop10Losses: number;
  vsTop30Wins: number;
  vsTop30Losses: number;
  predictor: SubModelRank;
  goldenMean: SubModelRank;
  recent: SubModelRank;
  strongRecent: SubModelRank;
  conference: string;
  conferenceDivision: string;
}

export interface ConferenceRanking {
  rank: number;
  name: string;
  division: string;
  centralMean: number;
  simpleAverage: number;
  win50: number;
  teamsCount?: number;
}

export interface GamePrediction {
  gameIndex: number;
  locationType: 'N' | 'C' | 'H' | string; // Neutral, Closeby, Home
  favoriteTeam: string;
  favoriteHome: boolean;
  underdogTeam: string;
  underdogHome: boolean;
  ratingSpread: number;
  predictorSpread: number;
  goldenMeanSpread: number;
  recentSpread: number;
  strongRecentSpread: number;
  moneyLine: number;
  winProbability: number;
  projectedHomeScore: number;
  projectedAwayScore: number;
  projectedTotalScore: number;
  homeMargin: number;
}

export interface EigenvectorPrediction {
  gameIndex: number;
  locationType: string;
  favoriteTeam: string;
  favoriteHome: boolean;
  spread: number;
  odds: number;
  confidencePercent: number;
  underdogTeam: string;
  underdogHome: boolean;
}

export interface SagarinMetadata {
  seasonYear: number;
  throughDate: string;
  weekNumber: number;
  homeAdvantage: number;
  lastFetchedAt: string;
  totalTeamsRated: number;
}

export interface SagarinDataset {
  metadata: SagarinMetadata;
  teams: TeamRating[];
  conferences: ConferenceRanking[];
  predictions: GamePrediction[];
  experimentalPredictions: GamePrediction[];
  eigenvectorPredictions: EigenvectorPrediction[];
}

export interface CacheStatus {
  isCached: boolean;
  lastFetchedAt: string | null;
  cacheExpiresAt: string | null;
  ttlSeconds: number;
  metadata: SagarinMetadata | null;
}
```

### File Structure
```
sagarin/
├── package.json
├── tsconfig.json
├── tsconfig.server.json
├── tsconfig.client.json
├── vite.config.ts
├── tailwind.config.js
├── postcss.config.js
├── index.html
├── data/
│   └── sagarin-cache.json (generated / cached data)
├── src/
│   ├── shared/
│   │   └── types.ts
│   ├── server/
│   │   ├── index.ts
│   │   ├── app.ts
│   │   ├── routes.ts
│   │   ├── fetcher.ts
│   │   ├── parser.ts
│   │   └── cache.ts
│   └── client/
│       ├── main.tsx
│       ├── App.tsx
│       ├── index.css
│       ├── services/
│       │   └── api.ts
│       └── components/
│           ├── Header.tsx
│           ├── RatingsTable.tsx
│           ├── ConferencesTable.tsx
│           ├── PredictionsTable.tsx
│           ├── SearchFilterBar.tsx
│           └── StatCard.tsx
└── tests/
    ├── fixtures/
    │   └── sample-sagarin.htm
    ├── parser.test.ts
    └── api.test.ts
```

### Architecture Diagram
```mermaid
graph TD
  Upstream[Sagarin Web Feed<br/>sagarin.com/sports/cfsend.htm] -->|HTTP GET| Fetcher[Fetcher Module]
  Fetcher --> CacheManager[Disk Cache Manager]
  CacheManager -->|Read / Write| Disk[(data/sagarin-cache.json)]
  CacheManager -->|Raw Text| Parser[Regex Text Parser]
  Parser -->|Structured SagarinDataset| Express[Express REST API]
  
  subgraph REST Endpoints
    Express --> Endpoint1[GET /api/ratings]
    Express --> Endpoint2[GET /api/conferences]
    Express --> Endpoint3[GET /api/predictions]
    Express --> Endpoint4[GET /api/status]
    Express --> Endpoint5[POST /api/refresh]
  end

  subgraph Frontend SPA
    Endpoint1 --> UIClient[API Client Service]
    Endpoint2 --> UIClient
    Endpoint3 --> UIClient
    Endpoint4 --> UIClient
    Endpoint5 --> UIClient
    UIClient --> Dashboard[React + Tailwind UI Dashboard]
    Dashboard --> Tab1[Ratings Table Component]
    Dashboard --> Tab2[Conferences Table Component]
    Dashboard --> Tab3[Predictions Table Component]
  end
```

### Risks
- **Upstream Format Changes**: Sagarin's HTML format is unversioned. Mitigation: The parser uses flexible regular expressions and falls back gracefully with warnings on unmatched rows; fixture-based unit tests ensure parser stability.
- **Upstream Outages or Rate Limits**: If `sagarin.com` is unreachable during a fetch, the cache manager serves stale cached data and logs a warning rather than failing user requests.
- **Data Encoding / Character Quirks**: Fixed-width text can include special spacing, plus/minus signs, and tie ranks. Mitigation: Strict tokenizer testing against real Sagarin HTML samples covering edge cases.

# Testing

### Validation Approach
Verification will be automated across three layers:
1. **Unit Testing**: Parser tests running against fixture HTML snapshots to ensure every team, conference, and prediction row parses accurately with correct types.
2. **Integration Testing**: API endpoint tests validating JSON schemas, query parameter filtering/sorting, cache TTL mechanics, and forced refresh.
3. **End-to-End Build & Run Verification**: Automated build of both server TypeScript and Vite client bundle, launching the server, and verifying healthy HTTP responses.

### Key Scenarios
- **Feed Parsing Accuracy**:
  - Verify all 266 teams are extracted with correct ranks, names, division ('A' or 'AA'), ratings, W-L records, schedule metrics, and sub-models (`PREDICTOR`, `GOLDEN_MEAN`, `RECENT`, `STRONG_RECENT`).
  - Verify conference rankings parse central mean, simple average, and WIN50% numbers accurately.
  - Verify matchup predictions extract favorites, underdogs, spreads, totals, moneylines, and home-field markers.
- **Cache Lifecycle**:
  - Initial request fetches upstream data and writes `data/sagarin-cache.json`.
  - Subsequent requests within 24 hours read directly from cache without outbound HTTP requests.
  - `POST /api/refresh` forces an upstream fetch, parses the fresh content, and overwrites the cache.
  - Stale cache fallback: when upstream is simulated as unreachable (e.g. mock error), the server returns cached data with a warning flag.
- **REST API Filtering and Sorting**:
  - `GET /api/ratings?search=Ohio` returns matching teams (Ohio State, Ohio).
  - `GET /api/ratings?conference=BIG%20TEN` returns only Big Ten teams.
  - `GET /api/ratings?division=A` filters to FBS teams only.
  - `GET /api/ratings?sortBy=predictorRating&sortOrder=desc` returns teams sorted by predictor score.
- **Frontend SPA Integration**:
  - Verify client bundle compiles cleanly with Vite and Tailwind CSS.
  - Verify UI switches between Ratings, Conferences, and Predictions tabs.
  - Verify table sorting and search filtering update displayed records dynamically.

### Edge Cases
- Teams with negative ratings or schedule values (e.g. `***UNRATED*** = -90.00`).
- Teams with hyphenated or multi-word names (e.g. `Miami-Florida`, `Southern California`, `North Dakota State`).
- Negative spreads and odds in the predictions section.
- Matchups with neutral site indicators (`N`) vs closeby indicators (`C`) vs home `@` markers.

### Test Changes
- `tests/fixtures/sample-sagarin.htm`: Real HTML snapshot of Sagarin CFB ratings page.
- `tests/parser.test.ts`: Jest / Vitest unit tests verifying `parseSagarinText()`.
- `tests/api.test.ts`: Supertest / HTTP integration tests testing all `/api/*` routes.

# Delivery Steps

### ✓ Step 1: Project initialization and shared data contracts
The project repository is initialized with TypeScript, shared data models, and build configuration for both server and client.

- Initialize `package.json` with scripts for development, building, testing, and starting the server.
- Configure `tsconfig.json` for Node.js backend and browser client modules.
- Set up Vite and Tailwind CSS build pipelines in `vite.config.ts` and `tailwind.config.js`.
- Define shared TypeScript interfaces and types in `src/shared/types.ts` covering `TeamRating`, `ConferenceRanking`, `GamePrediction`, `EigenvectorPrediction`, `Metadata`, and `SagarinDataset`.

### ✓ Step 2: Sagarin feed parser and disk caching layer
Sagarin HTML/text feed is fetched, parsed into typed structured data, and persisted to a local disk JSON cache with TTL support.

- Implement `src/server/fetcher.ts` using `fetch` to retrieve raw HTML from `https://sagarin.com/sports/cfsend.htm` with timeout and error handling.
- Implement `src/server/parser.ts` with robust regular expressions to parse header metadata, 266-team ratings table (ranks, division, W-L, schedule strength, sub-model scores), conference rankings (central mean, simple average, WIN50%), and weekly game predictions / eigenvector analysis.
- Implement `src/server/cache.ts` to manage on-disk JSON caching (`data/sagarin-cache.json`) with configurable TTL (default 24 hours), read/write operations, and forced cache invalidation.
- Add unit tests in `tests/parser.test.ts` validating parser accuracy against sample Sagarin feed fixtures.

### ✓ Step 3: Node.js REST API service
A Node.js HTTP server exposes REST API endpoints for querying parsed Sagarin ratings, conferences, predictions, and triggering cache refreshes.

- Implement the server in `src/server/app.ts` using Express / Fastify with CORS, JSON body parsing, and error handling middleware.
- Create REST endpoints in `src/server/routes.ts`: `GET /api/ratings` (with query filtering by name, conference, division, and server-side/client-side sorting options), `GET /api/conferences`, `GET /api/predictions`, `GET /api/status`, and `POST /api/refresh`.
- Configure static asset serving middleware to host the compiled frontend dashboard from `dist/client`.
- Add integration tests in `tests/api.test.ts` verifying API endpoint contracts and cache refresh behaviors.

### ✓ Step 4: Interactive Web Dashboard frontend
A responsive Single-Page Application is built with Vite, Tailwind CSS, and interactive data tables with real-time sorting and filtering.

- Implement client data fetching services and state management in `src/client/services/api.ts` and custom React hooks.
- Create `src/client/components/RatingsTable.tsx` featuring multi-column sorting, text search, conference filtering, division tabs (FBS / FCS), and sub-model toggle columns.
- Create `src/client/components/ConferencesTable.tsx` displaying central mean, simple average, and WIN50% standings.
- Create `src/client/components/PredictionsTable.tsx` presenting game spreads, moneylines, totals, and eigenvector matchup forecasts.
- Create `src/client/components/Header.tsx` displaying season week metadata, cache age, and a manual "Refresh Ratings" trigger button.
- Integrate all views into `src/client/App.tsx` with responsive layout and tab navigation.
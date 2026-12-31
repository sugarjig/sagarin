# Sagarin College Football Ratings Interface & REST API

A modern, high-performance interface and REST API for [Jeff Sagarin's College Football Ratings](https://sagarin.com/sports/cfsend.htm). 

This project scrapes and parses the fixed-width raw text data into structured JSON models, caches results locally on disk, exposes a clean REST API, and provides a fast, responsive Single-Page Application (SPA) dashboard built with React, Vite, and Tailwind CSS.

---

## Features

- **Automated Feed Parsing**: Robust regular-expression tokenizer that parses:
  - **266-Team Leaderboard**: Rank, Rating, Division (FBS `A` / FCS `AA`), W-L record, Schedule Strength & Rank, Records vs. Top 10 & Top 30, and individual sub-models (`PREDICTOR`, `GOLDEN_MEAN`, `RECENT`, `STRONG_RECENT`).
  - **Conference Standings**: Central Mean, Simple Average, and WIN50% rankings.
  - **Weekly Matchup Predictions**: Projected spreads, home/away scores, total points, moneylines, and win probabilities.
  - **Eigenvector Projections**: Odds, projected spreads, and confidence percentages.
- **Smart Local Disk Caching**:
  - Automatically caches parsed data to `data/sagarin-cache.json` with a 24-hour TTL to avoid unnecessary scraping.
  - Transparent fallback to stale cache if the upstream Sagarin website is temporarily unreachable.
  - Instant on-demand cache refresh via UI button or `POST /api/refresh`.
- **Ranking Trends**: Stores weekly team rank and rating snapshots in `data/ranking-snapshots.json` and charts them by season and team. Snapshots are recorded when the server successfully fetches a valid season/week; history is not scheduled, so weeks when the server does not fetch data cannot be reconstructed.
  - The history file is generated per installation and ignored by Git. A feed must contain at least 90% of its declared team count and, when replacing a saved week, must include every team in that saved snapshot; incomplete replacements are rejected to avoid erasing history. Failed writes are kept in memory and retried on cache hits, history reads, and later refreshes, but a process restart before a retry succeeds can lose that pending snapshot. Writes use an atomic file lock; if a process crashes and leaves a `.lock` directory, confirm no server is writing before removing it to resume collection.
- **RESTful API**: Clean JSON endpoints supporting filtering, searching, and sorting.
- **Interactive Web Dashboard**:
  - **Team Leaderboard**: Instant client-side search, conference dropdown filter, division selector (All / FBS / FCS), and multi-column sorting.
  - **Team Profiles**: Select a team name to view its record, ratings, schedule strength, top-opponent records, sub-models, and standard projected games.
  - **Favorites & Watchlist**: Pin teams from the leaderboard, keep favorites in browser storage, and view their ratings and upcoming predictions across all models.
  - **Head-to-Head Comparison**: Select two rated teams to compare their ratings, ranks, records, schedule strength, top-opponent records, and sub-models side by side.
  - **Ranking Trends**: Review each team’s rank and rating history with accessible charts and a weekly data table; gaps are shown when weeks or team ratings are missing.
  - **Sub-Model Insights**: Toggle columns to compare score-based (`PREDICTOR`) vs. momentum-based (`RECENT`) rankings.
  - **Conference Rankings View**: Ranked conference list comparing central mean and WIN50% strength.
  - **Matchup Predictions View**: Searchable list of weekly games with favorite/underdog odds, predicted spreads, and projected total points.
  - **Status & Controls**: Displays current season week, last update timestamp, and a manual "Refresh" button.

---

## Tech Stack

- **Backend**: Node.js, TypeScript, Express, TSX
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Testing**: Vitest, Supertest

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v22.22.2 or later in the 22.x line, v24.15.0 or later in the 24.x line, or v26 or higher)
- `npm` (v9 or higher)

### Installation

Clone the repository and install dependencies:

```bash
git clone git@github.com:sugarjig/sagarin.git
cd sagarin
npm install
```

---

## Usage & Development

### Running in Development Mode

Run the unified server with live reloading:

```bash
npm run dev
```

This starts the Express server (defaulting to port `3000`) serving both the REST API and the dashboard.

Alternatively, you can run the client and backend independently:
- **Server**: `npm run dev:server` (Port 3000)
- **Vite Client**: `npm run dev:client` (Port 5173, with API proxy to port 3000)

### Production Build

Build the static React client and compile the TypeScript server:

```bash
npm run build
```

Start the production server:

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## REST API Reference

All endpoints return JSON responses.

### `GET /api/ratings`
Returns the list of rated college football teams.

**Query Parameters:**
- `search` (string): Filter by team name (case-insensitive substring match).
- `conference` (string): Filter by conference name (e.g. `BIG TEN`, `SEC`, `ACC`).
- `division` (string): Filter by division (`A` for FBS, `AA` for FCS).
- `sortBy` (string): Field to sort by (`rank`, `rating`, `team`, `wins`, `losses`, `scheduleRating`, `scheduleRank`, `predictorRating`, `predictorRank`, `goldenMeanRating`, `goldenMeanRank`, `recentRating`, `recentRank`, `strongRecentRating`, `strongRecentRank`). Default: `rank`.
- `sortOrder` (string): Sort direction (`asc` or `desc`). Default: `asc`.
- `limit` (number): Maximum number of records to return.
- `offset` (number): Number of records to skip for pagination.

**Example Request:**
```bash
curl "http://localhost:3000/api/ratings?division=A&conference=SEC&sortBy=rating&sortOrder=desc"
```

### `GET /api/conferences`
Returns conference rankings, central mean, simple average, and WIN50% metrics.

**Example Request:**
```bash
curl "http://localhost:3000/api/conferences"
```

### `GET /api/predictions`
Returns weekly game predictions, projected spreads, moneylines, totals, and eigenvector matchup forecasts.

**Example Request:**
```bash
curl "http://localhost:3000/api/predictions"
```

### `GET /api/status`
Returns metadata regarding the cached dataset, last fetch timestamp, TTL expiration, and season week information.

**Example Request:**
```bash
curl "http://localhost:3000/api/status"
```

### `GET /api/trends`
Returns persisted weekly team rank and rating snapshots across seasons. Optionally filter by `seasonYear`.

**Example Request:**
```bash
curl "http://localhost:3000/api/trends?seasonYear=2026"
```

### `POST /api/refresh`
Forces an immediate re-fetch and parse from `sagarin.com`, updating the on-disk cache.

**Example Request:**
```bash
curl -X POST "http://localhost:3000/api/refresh"
```

---

## Running Tests

The test suite includes unit tests for the regex parser and caching engine, as well as integration tests for all REST API endpoints.

Run all tests:
```bash
npm test
```

Run tests in watch mode:
```bash
npm run test:watch
```

---

## Project Structure

```
sagarin/
├── data/
│   ├── sagarin-cache.json      # Generated file-based JSON cache
│   └── ranking-snapshots.json  # Persisted weekly rank and rating history
├── src/
│   ├── shared/
│   │   └── types.ts            # Shared TypeScript contracts and interfaces
│   ├── server/
│   │   ├── index.ts            # Server entrypoint
│   │   ├── app.ts              # Express application configuration
│   │   ├── routes.ts           # REST API route handlers
│   │   ├── fetcher.ts          # HTTP data retrieval with timeouts & error handling
│   │   ├── parser.ts           # Fixed-width text parsing & tokenization
│   │   ├── snapshotStore.ts    # Durable weekly ranking history
│   │   └── cache.ts            # File-based caching and TTL management
│   └── client/
│       ├── main.tsx            # React application entrypoint
│       ├── App.tsx             # Main dashboard layout and tab navigation
│       ├── index.css           # Tailwind CSS imports and base styles
│       ├── services/
│       │   └── api.ts          # Client API fetch service
│       └── components/
│           ├── Header.tsx           # Status bar, metadata & refresh button
│           ├── RankingTrends.tsx    # Season and team history charts and table
│           ├── RatingsTable.tsx     # Team rankings table with sort & filter
│           ├── ConferencesTable.tsx # Conference standings table
│           ├── PredictionsTable.tsx # Matchup spreads & totals table
│           ├── SearchFilterBar.tsx  # Search input & conference/division filters
│           └── StatCard.tsx         # Overview metrics cards
├── tests/
│   ├── fixtures/
│   │   └── sample-sagarin.htm  # Offline HTML fixture for testing
│   ├── parser.test.ts          # Parser unit tests
│   ├── cache.test.ts           # Cache manager unit tests
│   ├── snapshot-store.test.ts  # Ranking snapshot persistence tests
│   ├── ranking-trends.test.tsx # Ranking trends UI tests
│   └── api.test.ts             # Express REST API integration tests
├── package.json
├── tsconfig.json
├── vite.config.ts
└── tailwind.config.js
```

---

## License

ISC

# Architecture

## Goals

DRPI is structured to make every displayed research claim reproducible and inspectable. The main constraints are deterministic analytics, offline operation, explicit source status, portable persistence, and strict separation between presentation and calculation.

> For research and educational purposes only. Not investment advice.

## System context

```mermaid
flowchart TB
    Browser[React browser client]
    API[FastAPI application]
    Services[Research service orchestration]
    Analytics[Pure analytics modules]
    Repository[SQLAlchemy repository]
    Cache[File / Redis provider cache]
    Database[(SQLite or PostgreSQL)]
    Seed[Versioned seed evidence]
    Provider[Yahoo Finance via yfinance]

    Browser -->|validated JSON requests| API
    API --> Services
    Services --> Analytics
    Services --> Repository
    Services --> Cache
    Repository --> Database
    Seed --> Repository
    Cache --> Seed
    Cache -. live mode only .-> Provider
```

## Layer responsibilities

| Layer | Location | Owns | Must not own |
|---|---|---|---|
| UI | `frontend/src` | Routing, controls, queries, rendering, accessible summaries, safe client downloads | Score formulas, provider calls, persistence |
| API | `backend/app/main.py`, `schemas.py` | HTTP validation, error mapping, security headers, endpoint contracts | Numerical implementation |
| Services | `backend/app/services.py`, `reports.py` | Workflow composition, calculation metadata, deterministic narrative/export assembly | Raw SQL, browser state |
| Analytics | `backend/app/analytics` | Price, event, derivative, valuation, quality, scoring, and scenario functions | HTTP, provider I/O, database sessions |
| Repository | `backend/app/repository.py`, `database.py` | Models, queries, upserts, transaction boundaries | Provider behavior, UI formatting |
| Providers/cache | `backend/app/providers`, `provider_service.py`, `cache.py` | Upstream normalization, retries, TTL, stale fallback, cache provenance | Investment conclusions |
| Seed loader | `backend/app/seed.py` | Manifest verification and idempotent audited-data ingestion | Network calls |

## Request flow

1. Global browser filters are validated and serialized as a typed analysis request.
2. FastAPI/Pydantic rejects unknown symbols, invalid dates, excessive ranges, and out-of-bound parameters.
3. The service reads normalized observations through the repository.
4. Analytics calculate results without side effects.
5. The service records a calculation run with parameters, source snapshot, code version, formula version, run ID, and timestamp.
6. The API returns JSON-safe values; non-finite numbers are converted to `null`.
7. TanStack Query caches the response by the full filter key. React pages render values and source status without recalculating them.

## Offline and provider state machine

```mermaid
stateDiagram-v2
    [*] --> Demo: DRPI_DEMO_MODE=true
    Demo --> Seeded: read audited local data
    Seeded --> DemoResponse: mode=demo
    [*] --> Live: DRPI_DEMO_MODE=false
    Live --> FreshCache: unexpired cache exists
    Live --> Provider: cache absent or expired
    Provider --> Fresh: valid response
    Provider --> Stale: upstream failure + prior cache
    Provider --> Error: no valid response or cache
```

Demo mode never reaches the provider transition. A stale response carries its age and warning through the API to an explicit UI banner.

## Persistence

- SQLAlchemy 2 models support SQLite for local/demo use and PostgreSQL through `DRPI_DATABASE_URL`.
- Alembic is the production schema authority. The initial revision includes all tables and indexes.
- Seed loading is idempotent through natural-key upserts.
- Calculation runs are append-only provenance records.
- Provider payload cache is separate from normalized analytical tables.
- Redis is optional; the filesystem cache remains the local default and acts as a mirrored outage fallback when Redis is configured.

Core tables: `market_data`, `profiles`, `statements`, `events`, `defense_budgets`, `fundamentals_backlog`, `calculation_runs`, and `data_snapshots`.

## API surface

| Group | Endpoints |
|---|---|
| System | `GET /api/health`, `POST /api/refresh` |
| Data | `GET /api/universe`, `/api/market-data`, `/api/profiles`, `/api/statements`, `/api/events`, `/api/defense-budgets`, `/api/fundamentals`, `/api/data-quality` |
| Analysis | `POST /api/analysis/overview`, `/regimes`, `/event-study`, `/derivatives`, `/priced-in-score`, `/scenario`, `/valuation` |
| Reports | `POST /api/reports/custom-ticker`, `/api/reports/memo` |

Interactive schemas are served at `/api/docs`; OpenAPI JSON is served at `/api/openapi.json`.

## Frontend composition

- React Router provides lazy route boundaries.
- TanStack Query owns server state and cancellation.
- Zustand owns validated global research context and persists it to both URL and local storage.
- TanStack Table provides sorting, filtering, column visibility, and safe CSV export.
- ECharts is dynamically loaded and paired with an accessible text summary.
- Radix primitives provide keyboard-aware menus/dialogs.
- Markdown output is rendered through `rehype-sanitize`.

The production build uses route chunks and a separate ECharts vendor chunk. FastAPI serves the compiled SPA and falls back to the index only for non-API browser routes.

## Failure model

- Validation failures return structured 422 responses.
- Missing records remain missing and lower coverage.
- Provider failures use a labeled stale cache only when one exists.
- Error boundaries are expressed as retryable panels at query boundaries.
- Reports are deterministic; they do not call a language model.
- Demo refresh is a successful no-op with an explicit warning, not a simulated provider success.

## Deployment topology

The default image is a single-origin deployment: a Node build stage emits static assets and a non-root Python runtime serves both UI and API. The same application can be split behind a reverse proxy by setting `VITE_API_BASE_URL` at frontend build time and strict CORS origins at runtime.

See [Deployment](DEPLOYMENT.md) and [Security and privacy](SECURITY_PRIVACY.md).

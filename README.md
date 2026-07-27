# Defense Risk Premium Intelligence

**DRPI** is an auditable research application for testing whether the geopolitical conflict premium is already embedded in listed defense-contractor equities. It combines fixed market regimes, benchmark-relative returns, sourced event studies, historical valuation proxies, backlog support, momentum diagnostics, scenario sensitivity, and explicit data-quality grades.

> **For research and educational purposes only. Not investment advice.**

![DRPI executive overview](artifacts/screenshots/overview-desktop.png)

## Research answer from the audited snapshot

The seeded run supports a **“Hold / Selective Entry Only”** aggregate verdict—not a uniform sector-wide buy or sell conclusion.

- The median Priced-In Score is **44.5 / 100**, where a higher value means more evidence that conflict-related expectations are reflected in price.
- The selected contractor universe shows a **4.7% median annualized excess return versus SPY** in the post-24-February-2022 regime.
- Dispersion matters more than the aggregate: Rheinmetall and BAE Systems carry materially more modeled pricing heat than Lockheed Martin, RTX, and Northrop Grumman in this snapshot.
- Backlog and operating quality reduce modeled heat; rich valuation, benchmark-relative returns, regime shifts, event sensitivity, and price derivatives increase it.
- The evidence therefore indicates **selective—not universal—remaining attractiveness**, with less margin for error in the highest-scoring names.

These are deterministic outputs of the documented model and audited local data. They are not forecasts, target prices, or investment recommendations. Free-provider data can be delayed, revised, incomplete, or unavailable.

## What is included

- Eleven responsive analytical views plus keyboard command navigation
- Six contractors: LMT, RTX, NOC, GD, BA.L, and RHM.DE
- Configurable SPY, ITA, or XAR benchmark
- Fixed 2017–2019 baseline and post-24-February-2022 structural-break regime
- Trading-session-aware event studies with direct source evidence
- Seven-component, peer-relative Priced-In Score with coverage accounting
- Statement-derived P/E, P/S, and EV/EBITDA history
- Native-currency backlog and budget evidence—no unsupported currency aggregation
- Deterministic scenario and seeded Monte Carlo sensitivity
- Markdown, JSON, CSV, print/PDF, and custom-ticker reports
- Offline demo mode with audited seed artifacts and stale-cache labeling
- FastAPI OpenAPI docs, Alembic migrations, Docker, CI, unit tests, browser tests, accessibility scans, and screenshot automation

## Quick start

### One-command Docker run

Requirements: Docker Desktop or Docker Engine with Compose.

```shell
docker compose up --build
```

Open <http://localhost:8000>. The container starts in offline seeded mode, migrates its SQLite database, serves the API, and serves the compiled React application from the same origin.

### Local development

Requirements:

- Python 3.12+
- Node.js 24+
- npm 11+

```shell
copy .env.example .env
npm ci
npm run setup
npm run dev
```

On macOS/Linux, replace `copy` with `cp`. Then open:

- Application: <http://127.0.0.1:5173>
- API: <http://127.0.0.1:8000/api/health>
- OpenAPI: <http://127.0.0.1:8000/api/docs>

`npm run setup` creates the platform-appropriate virtual environment, installs backend and frontend dependencies, applies migrations, and loads the audited seed snapshot.

## Offline and live modes

`DRPI_DEMO_MODE=true` is the default. It guarantees that refresh and custom-research workflows do not make outbound provider requests. All app/API browser traffic remains local, and Playwright enforces this property.

To opt into free-provider refreshes, set `DRPI_DEMO_MODE=false`. For a non-local deployment, also configure `DRPI_REFRESH_TOKEN`, strict `DRPI_ALLOWED_ORIGINS`, persistent PostgreSQL/Redis endpoints as needed, TLS at the ingress, and monitoring. Never expose a refresh token or non-`VITE_` server secret to the frontend.

## Common commands

| Command | Purpose |
|---|---|
| `npm run dev` | Run FastAPI and Vite together |
| `npm run build` | Type-check and build the frontend |
| `npm test` | Run backend and frontend tests with coverage |
| `npm run test:e2e` | Run desktop/mobile Playwright workflows |
| `npm run screenshots` | Refresh reviewed screenshot artifacts |
| `npm run lint` | Run Ruff and ESLint |
| `npm run typecheck` | Run strict mypy and TypeScript checks |
| `npm run format:check` | Verify Python and frontend formatting |
| `npm run audit` | Audit Python/npm dependencies with the documented exception policy |
| `npm run db:migrate` | Upgrade the configured database to the latest Alembic revision |
| `npm run data:refresh` | Refresh provider data only when live mode is explicitly enabled |
| `npm run check` | Run the complete non-browser validation gate |

Install Chromium once before local browser testing with `npm run e2e:install`.

## Architecture

```mermaid
flowchart LR
    UI[React research UI] -->|typed JSON| API[FastAPI routes]
    API --> SVC[Deterministic services]
    SVC --> ANA[Analytics modules]
    SVC --> REPO[SQLAlchemy repository]
    SVC --> CACHE[Provider cache]
    REPO --> DB[(SQLite / PostgreSQL)]
    CACHE --> SEED[Audited offline snapshot]
    CACHE -. live mode only .-> YF[Yahoo Finance via yfinance]
```

The UI does not calculate investment outputs. API routes validate requests and delegate to services. Analytics are pure or deterministic functions. Persistence and provider access are isolated behind repository/cache layers. See [Architecture](docs/ARCHITECTURE.md).

## Data and evidence policy

1. Missing values remain `null`/“Unavailable”; they are never fabricated as zero.
2. Score percentiles use neutral 50 only for missing components, while coverage falls visibly.
3. Abnormal return is the arithmetic daily contractor return minus the aligned daily benchmark return.
4. Event dates map to the first available market session on or after the sourced calendar date.
5. London pence quotes are normalized to pounds only for same-currency valuation arithmetic.
6. Backlog and budget values remain in native currencies or percent of GDP; raw totals are not summed across currencies.
7. Every calculation response includes parameters, source status, code/formula version, generation time, and run identifier.

See [Methodology](docs/METHODOLOGY.md), [Data dictionary](docs/DATA_DICTIONARY.md), and [Source audit](docs/SOURCE_AUDIT.md).

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Methodology and limitations](docs/METHODOLOGY.md)
- [Data dictionary](docs/DATA_DICTIONARY.md)
- [Source audit and seed provenance](docs/SOURCE_AUDIT.md)
- [Design system and accessibility](docs/DESIGN_SYSTEM.md)
- [Deployment and operations](docs/DEPLOYMENT.md)
- [Security and privacy](docs/SECURITY_PRIVACY.md)
- [Contributing](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)

## Validation status

- Backend: 50 unit/integration tests, strict mypy, Ruff, and coverage gate
- Frontend: 22 Vitest/Testing Library tests with V8 coverage thresholds
- Browser: desktop and 390 px workflows, route tour, local-only traffic, stale mode, filter persistence, exports, accessibility, and screenshots
- Database: clean upgrade, metadata parity check, seed, and full downgrade
- Supply chain: npm policy gate and `pip-audit`
- Container: non-root user, dropped Linux capabilities, read-only root filesystem, health check, and CI smoke test

The exact result of each command is authoritative for the current checkout.

## Disclaimer

For research and educational purposes only. Not investment advice. No result in this repository is a solicitation, recommendation, guarantee, or substitute for independent professional advice.

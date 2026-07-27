# Deployment and operations

## Supported modes

| Mode | Database | Cache | Network provider | Intended use |
|---|---|---|---|---|
| Local seeded | SQLite | Filesystem | Disabled | Development, review, demos |
| Docker seeded | SQLite volume | Filesystem volume | Disabled | Reproducible single-node deployment |
| Online single node | SQLite/PostgreSQL | Filesystem/Redis | Enabled | Controlled refresh research service |
| Production | PostgreSQL | Redis recommended | Explicitly enabled | Multi-worker deployment behind TLS ingress |

> For research and educational purposes only. Not investment advice.

## Docker Compose

Run `docker compose up --build`, then open <http://localhost:8000>. The image:

1. Builds the frontend in a Node 24 stage.
2. Installs only backend runtime dependencies into Python 3.12 slim.
3. Runs as UID/GID 10001.
4. Applies Alembic migrations.
5. Seeds verified local evidence idempotently.
6. Serves FastAPI and the compiled SPA on port 8000.

Compose drops all Linux capabilities, enables `no-new-privileges`, makes the root filesystem read-only, mounts only `/app/data` writable, and provides a bounded `noexec` temporary filesystem.

## Environment reference

| Variable | Default | Production guidance |
|---|---|---|
| `DRPI_ENVIRONMENT` | `development` | Set `production` to suppress internal exception details |
| `DRPI_DEMO_MODE` | `true` | Leave true unless provider egress is intentional |
| `DRPI_DATABASE_URL` | SQLite under `./data` | Use a TLS-capable PostgreSQL URL for multiple workers |
| `DRPI_CACHE_DIR` | `./data/cache` | Mount persistent storage for the local cache or Redis outage mirror |
| `DRPI_SEED_DIR` | backend seed directory | Keep immutable in production |
| `DRPI_REDIS_URL` | unset | Set for shared provider cache; the runtime image includes the Redis client |
| `DRPI_REFRESH_TOKEN` | unset | Generate a high-entropy secret; required to authorize live refresh when set |
| `DRPI_ALLOWED_ORIGINS` | local Vite origins | Exact HTTPS browser origins only; never `*` with secrets |
| `DRPI_MARKET_CACHE_TTL_SECONDS` | 86,400 | Tune to provider policy and freshness needs |
| `DRPI_STATEMENT_CACHE_TTL_SECONDS` | 604,800 | Tune conservatively; statements change less often |
| `DRPI_LOG_LEVEL` | `INFO` | Use `INFO` or `WARNING`; avoid payload logging |
| `VITE_API_BASE_URL` | same origin | Set only at frontend build time for split topology |

Only variables beginning with `VITE_` are browser-visible. Never put secrets in them.

## Database lifecycle

- Upgrade: `npm run db:migrate`
- Inspect current revision: `.venv` Python with `-m alembic current`
- Generate a reviewed revision: Alembic `revision --autogenerate`
- Validate parity: Alembic `check`
- Roll back one revision only after testing its data-loss behavior.

Back up the database before migration. For PostgreSQL, use platform-native consistent backups and test restoration. For seeded SQLite, stop the process and copy the database plus cache directory; the immutable seed can always rebuild normalized base tables.

An older development database created before migration tracking may require a reviewed `alembic stamp head` only when its schema is confirmed identical. Do not stamp an unknown production schema.

## Reverse proxy and TLS

- Terminate TLS at a trusted ingress and redirect HTTP to HTTPS.
- Add HSTS at the ingress after all subdomains are HTTPS-ready.
- Preserve `X-Request-ID` or let the app generate one.
- Set body and request-rate limits. Analytical request bodies are small.
- Forward only required headers; never log `X-DRPI-Refresh-Token`.
- Keep `/api/docs` private if operational policy treats schemas as internal.
- The app emits CSP, frame denial, MIME sniffing prevention, referrer, and permissions headers. Review CSP if the deployment intentionally separates origins.

## Scaling

- SQLite supports one application worker for this workload. Do not run concurrent writers over network-mounted SQLite.
- Use PostgreSQL before increasing Uvicorn workers or replicas.
- Use shared Redis/provider cache before scaling online refresh across replicas.
- Analytics are CPU/dataframe heavy; cap request concurrency at the proxy and benchmark the selected universe/date range.
- Browser E2E intentionally uses two workers to avoid unrealistic local analytics contention.

## Refresh operations

Demo refresh is a labeled no-op. In online mode:

1. Confirm upstream terms and egress policy.
2. Supply the refresh token in `X-DRPI-Refresh-Token`.
3. Request only validated symbols.
4. Review fresh/stale status and data-quality changes.
5. Do not overwrite the audited seed implicitly; use the dedicated snapshot script and review workflow for a new release artifact.

## Health and observability

- Liveness/readiness baseline: `GET /api/health`
- Correlation: response `X-Request-ID`
- Timing: response `Server-Timing`
- Logs: structured-enough event messages without market payloads or secrets
- CI: migration, tests, production build, browser workflows, container build, and health smoke test

The health endpoint proves process availability and mode, not provider freshness. Monitor Data Quality/source status separately.

## Release and rollback

1. Run `npm run check`, `npm run audit`, and `npm run test:e2e`.
2. Verify a fresh migration and backup restoration.
3. Build the immutable image by commit SHA.
4. Deploy migrations before or with the compatible application image.
5. Smoke-test health, overview, source status, exports, and CSP headers.
6. Roll back the image only when its schema is backward-compatible; otherwise apply the reviewed downgrade/restore plan.

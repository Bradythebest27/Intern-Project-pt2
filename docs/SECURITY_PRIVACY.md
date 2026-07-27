# Security and privacy

## Scope and threat model

DRPI processes public market, filing, budget, and event information. It has no user accounts, brokerage integration, payment flow, order execution, or personalized portfolio data. Primary risks are poisoned provider data, malicious request parameters, unauthorized refresh/egress, unsafe rendered/exported content, supply-chain compromise, secret disclosure, and denial of service through expensive analytics.

> For research and educational purposes only. Not investment advice.

## Trust boundaries and controls

### HTTP input

- Pydantic bounds symbols, list sizes, date order/range, windows, scenarios, adjustments, years, and simulation counts.
- Ticker normalization allows only a narrow Yahoo-compatible character set and never builds executable SQL.
- SQLAlchemy uses parameterized queries.
- Validation and internal errors use stable JSON envelopes and request IDs; production hides exception detail.
- CORS permits exact configured origins, GET/POST/OPTIONS, and a minimal header set without credentials.

### Refresh and egress

- Demo mode short-circuits before provider access and is the default.
- Live refresh accepts an optional high-entropy server-side token and compares it in constant time.
- Browser code never receives provider credentials or refresh secrets.
- Provider requests use normalized inputs, bounded retries/timeouts, TTL cache, and explicit stale fallback.
- A stale response is labeled; it is never represented as freshly fetched.

### Rendering and exports

- External source links require HTTPS and receive `noopener`/`noreferrer` behavior.
- Memo Markdown is deterministic and sanitized before React rendering.
- Download file names are normalized client-side.
- CSV values that could become formulas are prefixed server-side.
- No API response is inserted as raw HTML.
- Non-finite numerical output becomes JSON `null`.

### Browser headers

FastAPI adds Content Security Policy, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, strict-origin referrer policy, camera/microphone/geolocation denial, and frame/base/form restrictions. HSTS belongs at the TLS ingress because local HTTP remains supported.

### Container

- Multi-stage build leaves Node and source tooling out of runtime.
- Dedicated non-root UID/GID 10001.
- Read-only root filesystem, writable named data volume, bounded `noexec` tempfs.
- All capabilities dropped and `no-new-privileges` enabled.
- Dependency installation uses lockfiles for npm and bounded Python requirements.

## Secrets

- `.env` and all `.env.*` except the example are ignored.
- Use a secret manager in deployed environments; do not bake `.env` into images.
- Rotate `DRPI_REFRESH_TOKEN` after suspected exposure.
- Treat PostgreSQL/Redis URLs as secrets when they contain credentials.
- Do not log authorization headers, DSNs, full environment dumps, or raw provider payloads.
- Only `VITE_` variables are intentionally embedded in browser assets; none may contain secrets.

## Privacy

- No PII is required or intentionally persisted.
- The app does not set analytics or advertising cookies.
- Global UI filters are stored locally in browser local storage and URL query parameters. They contain tickers, dates, benchmark, and model controls—not identity.
- Calculation-run records contain research parameters and source metadata, not IP addresses or user identifiers.
- Default demo mode makes no third-party data request.
- In online mode, the upstream provider can observe server IP, request timing, and requested symbols under its own policy.
- Error telemetry is not enabled by default. A reserved DSN setting must not be treated as an implemented consent/retention workflow.

Operators should define log retention, database backup retention, access control, and deletion policy appropriate to their jurisdiction even though the default dataset is public research data.

## Availability controls

- Request parameter bounds prevent unbounded universe/windows/simulations.
- Cache avoids unnecessary provider and calculation input traffic.
- Docker health check and CI smoke tests detect startup failures.
- Production ingress should add per-IP/token rate limits and bounded concurrent analytical requests.
- SQLite deployments use one worker; multi-worker deployments require PostgreSQL.

## Supply-chain policy

- Dependabot reviews npm, pip, and GitHub Actions updates.
- CI executes `pip-audit` and a fail-closed npm advisory policy.
- One temporary npm exception is documented for `GHSA-qwww-vcr4-c8h2`. The advisory concerns React Router RSC/server-action handling. DRPI uses client-only `BrowserRouter`, has no RSC build, no React Router framework server, and delegates mutations to validated FastAPI routes. All other advisories fail the policy script. Upgrade and remove the exception when a patched compatible release is available.
- The accepted exception is not a claim that vulnerable code is safe in every use; enabling React Router RSC/server actions invalidates the rationale.

## Residual risks

- A legitimate provider can publish revised or incorrect values.
- Official sources and issuer definitions can change after review.
- CSP permits inline styles because React/ECharts and dynamic heatmap intensity require them.
- Free-provider availability and symbol semantics are not guaranteed.
- Application authentication is intentionally limited to refresh authorization; put the entire service behind organizational access control when research must be private.

## Reporting vulnerabilities

See the repository [security policy](../SECURITY.md). Do not disclose a suspected exploitable issue in a public issue before maintainers have had a reasonable opportunity to assess it.

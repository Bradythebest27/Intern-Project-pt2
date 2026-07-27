# Data dictionary

All timestamps are ISO 8601. Dates are exchange/calendar dates without time zones. Monetary values preserve the source currency and scale unless a field explicitly says otherwise. Missing values are `null`, never inferred zero.

> For research and educational purposes only. Not investment advice.

## Persistent entities

### `market_data`

| Field | Type / unit | Meaning |
|---|---|---|
| `date` | date | Provider trading-session date |
| `ticker` | string | Yahoo-compatible symbol |
| `open`, `high`, `low`, `close` | quote currency | Unadjusted daily prices when supplied |
| `adjusted_close` | quote currency | Split/dividend-adjusted price used by analytics |
| `volume` | shares/units | Provider volume |
| `currency` | ISO-like code | Provider quote currency; London may use GBp/GBX |
| `source` | string | Provider or seed identity |
| `fetched_at` | timestamp | Snapshot acquisition time |

Unique key: `(date, ticker)`.

### `profiles`

One latest provider profile per symbol. Fields include `name`, `quote_type`, ETF category/family, `market_cap`, `total_assets`, `nav_price`, `fund_yield`, trailing/forward P/E, EV/revenue, EV/EBITDA, margins, growth, beta, currency, source, and fetch timestamp. Equity and ETF completeness use different required-field sets.

### `statements`

| Field | Meaning |
|---|---|
| `date` | Fiscal period end |
| `period_type` | `annual` or `quarterly` provider statement |
| `fiscal_year`, `fiscal_quarter`, `fiscal_period` | Fiscal labels |
| `revenue`, `ebitda`, `ebit`, `net_income` | Flow values in statement currency |
| `diluted_average_shares`, `ordinary_shares` | Share basis candidates |
| `total_debt`, `cash` | Fiscal-period stock values |
| `currency`, `source`, `fetched_at` | Provenance |

Unique key: `(ticker, date, period_type)`.

### `events`

`date`, concise `event` label, `category`, source organization, direct `source_url`, explanatory `notes`, and `is_custom`. Seeded records are reviewed evidence; custom events are user-supplied research inputs and do not silently become audited seed evidence.

### `defense_budgets`

Country/aggregate, region, year, `is_estimate`, `defense_spending_pct_gdp`, NATO source URL, and notes. Values are percent of GDP—not currency totals. Missing country/year observations remain absent.

### `fundamentals_backlog`

Reviewed company/fiscal-year observations: native `currency`, `unit_scale`, revenue, operating income, backlog, defense backlog, book-to-bill, manually reviewed revenue growth, filing URL/note, and review time. Derived `backlog_to_revenue` and manual operating margin are computed only from same-row fields.

### `calculation_runs`

UUID-like run ID, analysis type, canonical request parameters JSON, source snapshot JSON, code version, and generation timestamp. This is calculation provenance, not a user activity profile.

### `data_snapshots`

Provider, request type, SHA-256 cache key, cache status, canonical request parameters, schema version, fetch time, and stale age. Raw response bodies live in the cache store rather than this table.

## Common response objects

### Source status

| Field | Values / meaning |
|---|---|
| `mode` | `demo`, `fresh`, `cache`, or `stale` |
| `source` | Human-readable provider/snapshot identity |
| `fetched_at` | Acquisition timestamp |
| `cache_age_seconds` | Age when known |
| `warning` | Explicit caveat or fallback explanation |

### Calculation metadata

`run_id`, `generated_at`, `code_version`, `formula_version`, normalized `parameters`, and all `sources` used.

### Analysis request

| Field | Constraints |
|---|---|
| `tickers` | 1–20 validated symbols |
| `benchmark` | SPY, ITA, or XAR for standard workflows |
| `start_date`, `end_date` | Ordered, bounded ISO dates |
| `include_covid` | Visibility only; does not alter fixed baseline |

## Analytical fields

### Performance

`observations`, years represented at 252 sessions/year, compounded `total_return`, compounded `annualized_return`, sample-standard-deviation `annualized_volatility`, zero-risk-free `sharpe_proxy`, and `max_drawdown`.

### Regime row

Ticker; complete baseline/post-2022 performance objects; `return_regime_shift`; `volatility_regime_shift`; and post-2022 annualized excess return versus the selected benchmark.

### Event result

Sourced event fields plus mapped market session, completeness, warning, terminal CAR, and a curve of offset/date/abnormal return/CAR. Offset 0 is the mapped session. Terminal CAR is `null` for incomplete windows.

### Derivative summary

Latest annualized smoothed velocity and acceleration, raw-acceleration z-score, velocity/volatility trend quality, annualized jerk volatility, sign-based interpretation, and observation count.

### Valuation row

Fiscal year/date, selected price date, normalized and raw price, currency/conversion note, market-cap and enterprise-value proxies, share basis, period method, statement inputs, P/E, P/S, EV/EBITDA, and source.

### Score row

Ticker/name; 0–100 score; action band; coverage and available count; source metric values; seven 0–100 component percentiles; weighted contributions; missing-component names; nested valuation/fundamental evidence; and native market metadata.

Score direction is **higher = more modeled pricing heat**. Support components have negative weights.

### Scenario row

Ticker, historical base annual return, and three scenario objects. Each scenario has the combined annual adjustment, adjusted annual return, and compounded index outcome from 100. Optional Monte Carlo output reports seed, simulation count, assumption, and p05/p25/p50/p75/p95 terminal indices.

### Quality row

Ticker/type, 0–1 coverage, A–F grade, price row/date coverage, estimated missing sessions, profile completeness and fields, statement years, reviewed fundamental availability, backlog requirement, source age, and mode.

## Export contracts

- Markdown is deterministic and sanitized again before browser rendering.
- JSON preserves `null`, units, metadata, and source status.
- CSV is UTF-8 text. Cells beginning with `=`, `+`, `-`, `@`, tab, or carriage return are prefixed to prevent spreadsheet formula execution.
- Print/PDF uses the browser print stylesheet; it does not create a separate hidden analytical result.

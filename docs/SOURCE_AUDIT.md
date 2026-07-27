# Source audit and seed provenance

## Audit boundary

This document records the immutable evidence shipped for offline operation. It distinguishes generated provider artifacts from manually reviewed official-source records. Snapshot presence does not make free-provider data institutional, point-in-time, or error-free.

> For research and educational purposes only. Not investment advice.

## Provider snapshot

| Attribute | Value |
|---|---|
| Provider | Yahoo Finance through yfinance |
| Generated | 2026-07-27T01:05:18.176837+00:00 |
| Requested interval | Daily, 2017-01-01 through 2026-07-27 exclusive |
| Symbols | BA.L, GD, ITA, LMT, NOC, RHM.DE, RTX, SPY, XAR |
| Raw normalized rows | 22,230 market; 9 profiles; 26 statements |
| Schema | 1.0 |
| Caveat | No guaranteed reliability or institutional point-in-time accuracy |

The seed loader verifies byte length and SHA-256 of all six provider/manual data artifacts against `market_snapshot_manifest.json` before any database ingestion. Market rows with missing ticker/date/adjusted close are excluded during normalization; non-positive adjusted prices are rejected.

## Official/manual evidence

### Event registry

| Date | Event label | Direct authority | Research use |
|---|---|---|---|
| 2022-02-24 | Russia invades Ukraine | NATO official statement | Fixed structural-break date and event study |
| 2023-10-07 | Israel-Hamas war begins | United Nations Secretary-General statement | Event study |

Labels are concise registry descriptions. The direct source URL and explanatory note remain attached to every API/UI event result.

### Defense budgets

Forty-eight rows were transcribed from NATO’s *Defence Expenditure of NATO Countries (2014–2025)*, Table 3, as share of real GDP. Included series are France, Germany, Poland, United Kingdom, United States, NATO Europe and Canada, and NATO Total for selected 2017–2025 years. Estimate flags are preserved. Germany 2025 is absent because the report did not provide it; DRPI does not interpolate it.

Membership-composition notes for NATO aggregates remain attached because Finland and Sweden change the aggregate across years.

### Contractor fundamentals

| Symbol | Issuer source | Fiscal year | Currency | Key reviewed evidence |
|---|---|---:|---|---|
| LMT | Lockheed Martin FY2024 results | 2024 | USD bn | Revenue, operating profit, total backlog |
| RTX | RTX FY2024 results | 2024 | USD bn | Revenue, operating profit, total/defense backlog |
| NOC | Northrop Grumman 2024 annual report | 2024 | USD bn | Revenue, operating income, backlog, book-to-bill |
| GD | General Dynamics 2024 annual report | 2024 | USD bn | Revenue, operating earnings, backlog, book-to-bill |
| BA.L | BAE Systems 2024 annual report | 2024 | GBP bn | Sales, underlying EBIT, order backlog |
| RHM.DE | Rheinmetall FY2024 figures | 2024 | EUR bn | Sales, operating result, disclosed backlog |

Every row includes its direct issuer URL, definition note, and `reviewed_at` timestamp. BAE management measures and Rheinmetall backlog scope are explicitly labeled. Native currencies are preserved; the application does not add these six backlog totals.

## Artifact inventory

| File | Bytes | SHA-256 |
|---|---:|---|
| `defense_budgets.csv` | 8,880 | `d56ea285b79761d02ba92b470672445c2a76f1c2555f5b8f8de1f4f0ccab05e1` |
| `events.csv` | 663 | `cbd5c64565f99372e5b8fed599ed869924d16ee01fa062c998d5cd163cdeb95e` |
| `fundamentals_backlog.csv` | 2,382 | `074d18cc0988ad51a6f1aa8fde5058f215aee851e3b5529c32f29e46c8c17f83` |
| `market_data.csv.gz` | 620,938 | `f542d36f046652633c1abf0bbe1bcc2e118ad38585920d5bd9a3e4e829101063` |
| `market_snapshot_manifest.json` | 1,527 | `cd48df5feb3847e913f88922a30cee3cc95c20d65eb44c533802a28e8f2d6188` |
| `profiles.csv` | 1,901 | `16eecab70a8b848242157ef4fc13fc840ca69524d1eb4030ff89c7beb77bac0d` |
| `statements.csv` | 5,139 | `a4a739c1acbe9ef09f5ede7978136d37250ecd1d511928c0e330ab17544cd577` |

The manifest itself contains all six data-artifact hashes and row counts. Its own hash is a release-audit reference; source files and direct URLs remain the canonical review record.

## Refresh and review procedure

1. Run refresh only with explicit online mode and review provider errors/stale flags.
2. Generate a candidate snapshot with `scripts/refresh_seed_snapshot.py`; never mutate the release seed through an API request.
3. Compare date ranges, row counts, symbol/currency/type mappings, missingness, and large return outliers.
4. Re-open each official event, NATO report, and issuer filing before changing manual rows.
5. Preserve unavailable fields and source-definition caveats.
6. Rebuild hashes/manifest and run seed integrity, analytics regression, API, browser, and screenshot checks.
7. Record output-impact changes in the changelog and release notes.

## Known evidence limitations

- URLs can move or become inaccessible after review.
- Issuer backlog definitions are not harmonized.
- Free-provider profile/statement values can be revised without restatement history.
- yfinance is not an official Yahoo Finance API contract.
- Only two geopolitical events are included; this is intentionally visible rather than padded with weakly sourced observations.
- The snapshot is suitable for deterministic demonstration and research reproduction, not trade execution or regulated reporting.

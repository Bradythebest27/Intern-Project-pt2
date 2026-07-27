# Contributing

Thank you for improving DRPI. Changes must preserve auditability, deterministic calculations, explicit missingness, source evidence, and offline seeded operation.

> For research and educational purposes only. Not investment advice.

## Development workflow

1. Create a focused branch.
2. Run `npm ci` and `npm run setup` from the repository root.
3. Make the smallest coherent change; keep UI, service, analytics, provider, and persistence responsibilities separate.
4. Add tests for changed behavior, including missing and invalid inputs.
5. Run `npm run check`, `npm run audit`, and relevant Playwright tests.
6. Update documentation and the changelog when behavior, data, APIs, assumptions, or operations change.

## Data contributions

- Use direct official filings, official institution reports, or clearly labeled provider data.
- Add source URL, source note, units, native currency, fiscal period, review timestamp, and estimate status.
- Do not infer an unavailable value from narrative prose without a documented transformation.
- Preserve provider-derived statements separately from manually reviewed filing metrics.
- Update the snapshot manifest and hashes when generated market artifacts change.
- Add an analytics regression test for any correction that changes outputs.

## Code standards

- Python: Ruff format/lint, strict mypy, Pydantic validation, SQLAlchemy 2 patterns.
- TypeScript: strict mode, ESLint, Prettier, semantic HTML, keyboard access, and Testing Library behavior tests.
- Security: validate symbols, dates, ranges, file names, URLs, CSV cells, and refresh authorization at trust boundaries.
- Performance: avoid repeated provider calls and unbounded calculations; preserve cache and request limits.
- Accessibility: do not encode meaning only by color; every interactive control needs an accessible name and visible focus state.

## Pull-request checklist

- [ ] The change is deterministic and does not fabricate missing data.
- [ ] Benchmark/date semantics are unchanged or explicitly documented.
- [ ] Unit/integration tests cover normal, missing, and invalid cases.
- [ ] Demo mode works with outbound networking unavailable.
- [ ] Source provenance and disclaimer remain visible in research outputs.
- [ ] Database changes include an upgrade and downgrade migration.
- [ ] `npm run check` and `npm run audit` pass.
- [ ] Browser behavior was tested when UI or API contracts changed.

Do not commit secrets, local databases, caches, exported research, Playwright traces, or raw provider credentials.

"""Create an auditable Yahoo Finance seed snapshot.

Run only when online and review the generated manifest and source audit before
committing. Yahoo Finance is a convenience source with no reliability or
institutional point-in-time guarantee.
"""

from __future__ import annotations

import argparse
import hashlib
import json
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import pandas as pd
from app.constants import BENCHMARKS, CORE_CONTRACTORS, SCHEMA_VERSION
from app.providers.yahoo import YahooFinanceProvider

PROFILE_COLUMNS = [
    "ticker",
    "name",
    "quote_type",
    "category",
    "fund_family",
    "market_cap",
    "total_assets",
    "nav_price",
    "fund_yield",
    "trailing_pe",
    "forward_pe",
    "ev_revenue",
    "ev_ebitda",
    "profit_margin",
    "operating_margin",
    "revenue_growth",
    "beta",
    "beta_3y",
    "currency",
    "source",
    "fetched_at",
]

STATEMENT_COLUMNS = [
    "date",
    "ticker",
    "period_type",
    "fiscal_year",
    "fiscal_quarter",
    "fiscal_period",
    "revenue",
    "ebitda",
    "ebit",
    "net_income",
    "diluted_average_shares",
    "ordinary_shares",
    "total_debt",
    "cash",
    "currency",
    "source",
    "fetched_at",
]


def digest(path: Path) -> str:
    hasher = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            hasher.update(chunk)
    return hasher.hexdigest()


def validate_market(frame: pd.DataFrame, expected: set[str]) -> None:
    if frame.empty:
        raise ValueError("No market data was returned")
    missing = expected.difference(frame["ticker"].unique())
    if missing:
        raise ValueError(f"Market snapshot is missing tickers: {sorted(missing)}")
    if (pd.to_numeric(frame["adjusted_close"], errors="coerce") <= 0).any():
        raise ValueError("Market snapshot contains non-positive adjusted prices")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=Path("backend/data/seed"))
    parser.add_argument("--start", type=date.fromisoformat, default=date(2017, 1, 1))
    parser.add_argument(
        "--end", type=date.fromisoformat, default=datetime.now(timezone.utc).date()
    )
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    provider = YahooFinanceProvider()
    all_tickers = [*CORE_CONTRACTORS, *BENCHMARKS]
    market_response = provider.fetch_market_data(
        all_tickers, args.start, args.end + timedelta(days=1)
    )
    assert isinstance(market_response.data, pd.DataFrame)
    market = market_response.data
    validate_market(market, set(all_tickers))
    market_path = args.output / "market_data.csv.gz"
    market.to_csv(market_path, index=False, compression="gzip", date_format="%Y-%m-%d")

    profiles_response = provider.fetch_profiles(all_tickers)
    profiles = pd.DataFrame(profiles_response.data).reindex(columns=PROFILE_COLUMNS)
    if set(all_tickers).difference(profiles["ticker"]):
        raise ValueError("Profile snapshot is incomplete")
    profiles_path = args.output / "profiles.csv"
    profiles.to_csv(profiles_path, index=False)

    statements_response = provider.fetch_statements(list(CORE_CONTRACTORS))
    statements = pd.DataFrame(statements_response.data).reindex(
        columns=STATEMENT_COLUMNS
    )
    statements_path = args.output / "statements.csv"
    statements.to_csv(statements_path, index=False)

    generated_at = datetime.now(timezone.utc).isoformat()
    evidence_names = ["defense_budgets.csv", "events.csv", "fundamentals_backlog.csv"]
    evidence_files = [args.output / name for name in evidence_names]
    if missing_evidence := [path.name for path in evidence_files if not path.is_file()]:
        raise FileNotFoundError(
            f"Reviewed evidence files must exist before snapshot generation: {missing_evidence}"
        )
    files = [market_path, profiles_path, statements_path, *evidence_files]
    manifest: dict[str, Any] = {
        "schema_version": SCHEMA_VERSION,
        "generated_at": generated_at,
        "provider": provider.name,
        "provider_caveat": "No guaranteed reliability or institutional point-in-time accuracy.",
        "parameters": {
            "tickers": sorted(all_tickers),
            "start": args.start.isoformat(),
            "end_exclusive": (args.end + timedelta(days=1)).isoformat(),
            "interval": "1d",
        },
        "files": {
            path.name: {"sha256": digest(path), "bytes": path.stat().st_size}
            for path in files
        },
        "row_counts": {
            "market_data": len(market),
            "profiles": len(profiles),
            "statements": len(statements),
            "defense_budgets": len(pd.read_csv(args.output / "defense_budgets.csv")),
            "events": len(pd.read_csv(args.output / "events.csv")),
            "fundamentals_backlog": len(
                pd.read_csv(args.output / "fundamentals_backlog.csv")
            ),
        },
    }
    (args.output / "market_snapshot_manifest.json").write_text(
        json.dumps(manifest, indent=2, sort_keys=True) + "\n", encoding="utf-8"
    )
    print(json.dumps(manifest, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()

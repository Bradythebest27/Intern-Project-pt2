from __future__ import annotations

import csv
import hashlib
import json
from datetime import date
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import pandas as pd
from sqlalchemy.orm import Session

from .config import get_settings
from .database import DefenseBudget, EventRecord, Fundamental, MarketPoint, Profile, Statement
from .repository import Repository, normalize_datetime


def verify_market_manifest(seed_root: Path) -> dict[str, Any]:
    manifest_path = seed_root / "market_snapshot_manifest.json"
    if not manifest_path.exists():
        raise FileNotFoundError(f"Required seed manifest is missing: {manifest_path}")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    files = manifest.get("files")
    if not isinstance(files, dict) or not files:
        raise ValueError("Market seed manifest must contain a non-empty files object")
    for name, expected in files.items():
        if not isinstance(name, str) or not isinstance(expected, dict):
            raise ValueError("Market seed manifest contains an invalid file entry")
        if Path(name).name != name:
            raise ValueError("Market seed manifest file names must not contain paths")
        path = seed_root / name
        if not path.is_file():
            raise FileNotFoundError(f"Manifest seed file is missing: {path}")
        expected_bytes = expected.get("bytes")
        expected_hash = expected.get("sha256")
        if (
            not isinstance(expected_bytes, int)
            or not isinstance(expected_hash, str)
            or len(expected_hash) != 64
        ):
            raise ValueError(f"Seed manifest metadata is invalid for {name}")
        if path.stat().st_size != expected_bytes:
            raise ValueError(f"Seed size mismatch for {name}")
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        if digest != expected_hash:
            raise ValueError(f"Seed SHA-256 mismatch for {name}")
    return manifest


def _optional_float(value: Any) -> float | None:
    if value is None or str(value).strip() == "":
        return None
    number = float(value)
    if not pd.notna(number):
        return None
    return number


def _safe_url(value: str) -> str:
    parsed = urlparse(value)
    if parsed.scheme != "https" or not parsed.netloc:
        raise ValueError(f"Seed source URL must use HTTPS: {value}")
    return value


def _csv_rows(path: Path) -> list[dict[str, str]]:
    if not path.exists():
        raise FileNotFoundError(f"Required seed file is missing: {path}")
    with path.open(encoding="utf-8-sig", newline="") as handle:
        return list(csv.DictReader(handle))


def seed_database(
    session: Session, *, seed_dir: Path | None = None, force: bool = False
) -> dict[str, int]:
    seed_root = seed_dir or get_settings().seed_dir
    verify_market_manifest(seed_root)
    repository = Repository(session)
    counts: dict[str, int] = {}

    if force:
        for model in (MarketPoint, Profile, Statement, EventRecord, DefenseBudget, Fundamental):
            session.query(model).delete()
        session.commit()

    if repository.table_count(EventRecord) == 0:
        rows = _csv_rows(seed_root / "events.csv")
        event_records = [
            EventRecord(
                date=date.fromisoformat(row["date"]),
                event=row["event"].strip(),
                category=row["category"].strip(),
                source=row["source"].strip(),
                source_url=_safe_url(row["source_url"].strip()),
                notes=row["notes"].strip(),
                is_custom=False,
            )
            for row in rows
        ]
        session.add_all(event_records)
        counts["events"] = len(event_records)

    if repository.table_count(DefenseBudget) == 0:
        rows = _csv_rows(seed_root / "defense_budgets.csv")
        budget_records = [
            DefenseBudget(
                country=row["country"].strip(),
                region=row["region"].strip(),
                year=int(row["year"]),
                is_estimate=row["is_estimate"].strip().lower() in {"true", "1", "yes"},
                defense_spending_pct_gdp=float(row["defense_spending_pct_gdp"]),
                source_url=_safe_url(row["source_url"].strip()),
                notes=row["notes"].strip(),
            )
            for row in rows
        ]
        session.add_all(budget_records)
        counts["defense_budgets"] = len(budget_records)

    if repository.table_count(Fundamental) == 0:
        rows = _csv_rows(seed_root / "fundamentals_backlog.csv")
        fundamental_records = [
            Fundamental(
                ticker=row["ticker"].strip().upper(),
                company=row["company"].strip(),
                fiscal_year=int(row["fiscal_year"]),
                currency=row["currency"].strip().upper(),
                unit_scale=row["unit_scale"].strip(),
                revenue=_optional_float(row["revenue"]),
                operating_income=_optional_float(row["operating_income"]),
                backlog=_optional_float(row["backlog"]),
                defense_backlog=_optional_float(row["defense_backlog"]),
                book_to_bill=_optional_float(row["book_to_bill"]),
                manual_revenue_growth=_optional_float(row["manual_revenue_growth"]),
                source_url=_safe_url(row["source_url"].strip()),
                source_note=row["source_note"].strip(),
                reviewed_at=normalize_datetime(row["reviewed_at"]),
            )
            for row in rows
        ]
        session.add_all(fundamental_records)
        counts["fundamentals"] = len(fundamental_records)

    if repository.table_count(Profile) == 0:
        rows = _csv_rows(seed_root / "profiles.csv")
        profile_records = [
            Profile(
                ticker=row["ticker"].strip().upper(),
                name=row["name"].strip(),
                quote_type=row["quote_type"].strip().upper(),
                category=row["category"].strip() or None,
                fund_family=row["fund_family"].strip() or None,
                market_cap=_optional_float(row["market_cap"]),
                total_assets=_optional_float(row["total_assets"]),
                nav_price=_optional_float(row["nav_price"]),
                fund_yield=_optional_float(row["fund_yield"]),
                trailing_pe=_optional_float(row["trailing_pe"]),
                forward_pe=_optional_float(row["forward_pe"]),
                ev_revenue=_optional_float(row["ev_revenue"]),
                ev_ebitda=_optional_float(row["ev_ebitda"]),
                profit_margin=_optional_float(row["profit_margin"]),
                operating_margin=_optional_float(row["operating_margin"]),
                revenue_growth=_optional_float(row["revenue_growth"]),
                beta=_optional_float(row["beta"]),
                beta_3y=_optional_float(row["beta_3y"]),
                currency=row["currency"].strip() or None,
                source=row["source"].strip(),
                fetched_at=normalize_datetime(row["fetched_at"]),
            )
            for row in rows
        ]
        session.add_all(profile_records)
        counts["profiles"] = len(profile_records)

    if repository.table_count(Statement) == 0:
        rows = _csv_rows(seed_root / "statements.csv")
        statement_records = [
            Statement(
                date=date.fromisoformat(row["date"]),
                ticker=row["ticker"].strip().upper(),
                period_type=row["period_type"].strip().lower(),
                fiscal_year=int(row["fiscal_year"]),
                fiscal_quarter=int(row["fiscal_quarter"])
                if row["fiscal_quarter"].strip()
                else None,
                fiscal_period=row["fiscal_period"].strip() or None,
                revenue=_optional_float(row["revenue"]),
                ebitda=_optional_float(row["ebitda"]),
                ebit=_optional_float(row["ebit"]),
                net_income=_optional_float(row["net_income"]),
                diluted_average_shares=_optional_float(row["diluted_average_shares"]),
                ordinary_shares=_optional_float(row["ordinary_shares"]),
                total_debt=_optional_float(row["total_debt"]),
                cash=_optional_float(row["cash"]),
                currency=row["currency"].strip() or None,
                source=row["source"].strip(),
                fetched_at=normalize_datetime(row["fetched_at"]),
            )
            for row in rows
        ]
        session.add_all(statement_records)
        counts["statements"] = len(statement_records)

    if repository.table_count(MarketPoint) == 0:
        path = seed_root / "market_data.csv.gz"
        if not path.exists():
            path = seed_root / "market_data.csv"
        frame = pd.read_csv(path, parse_dates=["date", "fetched_at"])
        required = {
            "date",
            "ticker",
            "open",
            "high",
            "low",
            "close",
            "adjusted_close",
            "volume",
            "currency",
            "source",
            "fetched_at",
        }
        missing = required.difference(frame.columns)
        if missing:
            raise ValueError(f"Market seed is missing columns: {sorted(missing)}")
        frame = frame.dropna(subset=["date", "ticker", "adjusted_close"])
        if (frame["adjusted_close"] <= 0).any():
            raise ValueError("Market seed contains non-positive adjusted prices")
        frame["date"] = frame["date"].dt.date
        mappings = [
            {str(key): None if pd.isna(value) else value for key, value in row.items()}
            for row in frame.to_dict(orient="records")
        ]
        session.bulk_insert_mappings(MarketPoint, mappings)
        counts["market_data"] = len(mappings)

    session.commit()
    return counts

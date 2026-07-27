from __future__ import annotations

from datetime import UTC, date, datetime
from typing import Any

EQUITY_FIELDS = [
    "market_cap",
    "trailing_pe",
    "forward_pe",
    "ev_ebitda",
    "operating_margin",
    "revenue_growth",
    "beta",
]
ETF_FIELDS = ["total_assets", "nav_price", "fund_yield", "category", "fund_family", "beta_3y"]


def profile_completeness(profile: dict[str, Any] | None) -> tuple[float, list[str], str]:
    if not profile:
        return 0.0, [], "unknown"
    quote_type = str(profile.get("quote_type") or "unknown").lower()
    fields = ETF_FIELDS if quote_type in {"etf", "fund", "mutualfund"} else EQUITY_FIELDS
    available = [field for field in fields if profile.get(field) is not None]
    return len(available) / len(fields), available, quote_type


def coverage_grade(coverage: float) -> str:
    if coverage >= 0.9:
        return "A"
    if coverage >= 0.75:
        return "B"
    if coverage >= 0.55:
        return "C"
    if coverage >= 0.35:
        return "D"
    return "F"


def assess_data_quality(
    ticker: str,
    price_rows: list[dict[str, Any]],
    profile: dict[str, Any] | None,
    statement_years: list[int],
    fundamental: dict[str, Any] | None,
    *,
    demo_mode: bool,
) -> dict[str, Any]:
    profile_score, profile_fields, quote_type = profile_completeness(profile)
    is_etf = quote_type in {"etf", "fund", "mutualfund"}
    dates = sorted(
        row["date"] if isinstance(row["date"], date) else date.fromisoformat(str(row["date"])[:10])
        for row in price_rows
    )
    expected_sessions = max(1, int((dates[-1] - dates[0]).days * 252 / 365.25)) if dates else 1
    missing_sessions = max(0, expected_sessions - len(dates)) if dates else None
    price_coverage = min(1.0, len(dates) / 1500)
    statement_coverage = min(1.0, len(set(statement_years)) / 4) if not is_etf else 1.0
    fundamental_coverage = 1.0 if is_etf or fundamental else 0.0
    overall = (
        0.45 * price_coverage
        + 0.30 * profile_score
        + 0.15 * statement_coverage
        + 0.10 * fundamental_coverage
    )
    source_age_days = None
    fetched = profile.get("fetched_at") if profile else None
    if fetched:
        timestamp = (
            fetched
            if isinstance(fetched, datetime)
            else datetime.fromisoformat(str(fetched).replace("Z", "+00:00"))
        )
        if timestamp.tzinfo is None:
            timestamp = timestamp.replace(tzinfo=UTC)
        source_age_days = max(0, (datetime.now(UTC) - timestamp).days)
    return {
        "ticker": ticker,
        "quote_type": quote_type,
        "coverage": overall,
        "grade": coverage_grade(overall),
        "price_rows": len(dates),
        "date_start": dates[0].isoformat() if dates else None,
        "date_end": dates[-1].isoformat() if dates else None,
        "missing_sessions_estimate": missing_sessions,
        "profile_completeness": profile_score,
        "profile_fields_available": profile_fields,
        "statement_years": sorted(set(statement_years)),
        "manual_fundamental_available": bool(fundamental) if not is_etf else None,
        "backlog_required": not is_etf,
        "source_age_days": source_age_days,
        "status": "demo" if demo_mode else "fresh",
    }

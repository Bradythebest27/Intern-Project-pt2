from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

FLOW_COLUMNS = ["revenue", "ebitda", "ebit", "net_income"]
STOCK_COLUMNS = ["total_debt", "cash", "ordinary_shares"]


def normalize_price_currency(
    price: float, ticker: str, price_currency: str | None
) -> tuple[float, str | None, str | None]:
    """Convert London pence quotes to pounds while preserving EUR and USD."""
    currency = price_currency or ""
    if ticker.upper().endswith(".L") and (
        currency in {"GBp", "GBX", "GBPENCE"} or (currency == "GBP" and price > 200)
    ):
        return price / 100.0, "GBP", "London quote converted from pence to pounds"
    return price, price_currency, None


def annualize_quarterly_statements(quarterly: pd.DataFrame) -> pd.DataFrame:
    """Annualize four quarters: sum flows, use latest stocks, and average shares."""
    if quarterly.empty:
        return quarterly.copy()
    frame = quarterly.copy().sort_values("date")
    rows: list[dict[str, Any]] = []
    for ticker, group in frame.groupby("ticker"):
        for end in range(3, len(group)):
            window = group.iloc[end - 3 : end + 1]
            if len(window) < 4:
                continue
            row: dict[str, Any] = {
                "ticker": ticker,
                "date": window.iloc[-1]["date"],
                "period_type": "ttm_from_quarters",
                "fiscal_year": pd.Timestamp(window.iloc[-1]["date"]).year,
                "fiscal_period": "TTM",
                "currency": window.iloc[-1].get("currency"),
                "source": window.iloc[-1].get("source"),
            }
            for column in FLOW_COLUMNS:
                values = (
                    pd.to_numeric(window[column], errors="coerce")
                    if column in window
                    else pd.Series(dtype=float)
                )
                row[column] = float(values.sum()) if values.notna().all() else None
            for column in STOCK_COLUMNS:
                values = (
                    pd.to_numeric(window[column], errors="coerce").dropna()
                    if column in window
                    else pd.Series(dtype=float)
                )
                row[column] = float(values.iloc[-1]) if not values.empty else None
            for column in ("diluted_average_shares",):
                values = (
                    pd.to_numeric(window[column], errors="coerce").dropna()
                    if column in window
                    else pd.Series(dtype=float)
                )
                row[column] = float(values.mean()) if not values.empty else None
            rows.append(row)
    return pd.DataFrame(rows)


def historical_valuation(
    statements: pd.DataFrame,
    prices: pd.Series,
    ticker: str,
    *,
    price_currency: str | None = None,
    lookback_tolerance_days: int = 14,
) -> list[dict[str, Any]]:
    if statements.empty or prices.empty:
        return []
    ticker_statements = statements[statements["ticker"] == ticker].copy()
    annual = ticker_statements[ticker_statements["period_type"].str.lower() == "annual"]
    if annual.empty:
        quarters = ticker_statements[ticker_statements["period_type"].str.lower() == "quarterly"]
        annual = annualize_quarterly_statements(quarters)
    if annual.empty:
        return []
    clean_prices = pd.to_numeric(prices, errors="coerce").where(lambda series: series > 0).dropna()
    clean_prices.index = pd.DatetimeIndex(pd.to_datetime(clean_prices.index)).as_unit("ns")
    rows: list[dict[str, Any]] = []
    for _, statement in annual.sort_values("date").iterrows():
        fiscal_date = pd.Timestamp(statement["date"]).as_unit("ns")
        candidates = clean_prices.loc[
            (clean_prices.index <= fiscal_date)
            & (clean_prices.index >= fiscal_date - pd.Timedelta(lookback_tolerance_days, unit="D"))
        ]
        if candidates.empty:
            continue
        raw_price = float(candidates.iloc[-1])
        price, normalized_currency, conversion_note = normalize_price_currency(
            raw_price, ticker, price_currency
        )
        diluted = _positive(statement.get("diluted_average_shares"))
        ordinary = _positive(statement.get("ordinary_shares"))
        shares = diluted or ordinary
        share_basis = (
            "diluted average shares"
            if diluted
            else ("ordinary shares fallback" if ordinary else None)
        )
        market_cap = price * shares if shares is not None else None
        debt = _nonnegative(statement.get("total_debt")) or 0.0
        cash = _nonnegative(statement.get("cash")) or 0.0
        enterprise_value = market_cap + debt - cash if market_cap is not None else None
        net_income = _positive(statement.get("net_income"))
        revenue = _positive(statement.get("revenue"))
        ebitda = _positive(statement.get("ebitda"))
        rows.append(
            {
                "fiscal_year": int(statement["fiscal_year"]),
                "fiscal_date": fiscal_date.date().isoformat(),
                "price_date": candidates.index[-1].date().isoformat(),
                "fiscal_year_end_price": price,
                "raw_quote_price": raw_price,
                "currency": normalized_currency or statement.get("currency"),
                "conversion_note": conversion_note,
                "market_cap_proxy": market_cap,
                "enterprise_value_proxy": enterprise_value,
                "share_basis": share_basis,
                "period_method": statement.get("period_type"),
                "revenue": revenue,
                "ebitda": ebitda,
                "net_income": net_income,
                "total_debt": debt,
                "cash": cash,
                "pe": market_cap / net_income if market_cap is not None and net_income else None,
                "ps": market_cap / revenue if market_cap is not None and revenue else None,
                "ev_ebitda": enterprise_value / ebitda
                if enterprise_value is not None and ebitda
                else None,
                "source": statement.get("source"),
            }
        )
    return rows


def valuation_summary(rows: list[dict[str, Any]], metric: str) -> dict[str, float | None]:
    if metric not in {"pe", "ps", "ev_ebitda"}:
        raise ValueError("metric must be pe, ps, or ev_ebitda")
    values = np.asarray([row[metric] for row in rows if row.get(metric) is not None], dtype=float)
    values = values[np.isfinite(values) & (values > 0)]
    if not values.size:
        return {"current": None, "median": None, "q1": None, "q3": None, "premium_to_median": None}
    current = float(values[-1])
    median = float(np.median(values))
    return {
        "current": current,
        "median": median,
        "q1": float(np.percentile(values, 25)),
        "q3": float(np.percentile(values, 75)),
        "premium_to_median": current / median - 1.0 if median > 0 else None,
    }


def _positive(value: Any) -> float | None:
    try:
        number = float(value)
        return number if np.isfinite(number) and number > 0 else None
    except (TypeError, ValueError):
        return None


def _nonnegative(value: Any) -> float | None:
    try:
        number = float(value)
        return number if np.isfinite(number) and number >= 0 else None
    except (TypeError, ValueError):
        return None

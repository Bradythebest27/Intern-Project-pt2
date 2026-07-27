from __future__ import annotations

from datetime import UTC, date, datetime
from typing import Any

import pandas as pd
import yfinance as yf  # type: ignore[import-untyped]

from .base import ProviderResponse


def _nullable_number(value: Any) -> float | None:
    try:
        if value is None or pd.isna(value):
            return None
        return float(value)
    except (TypeError, ValueError):
        return None


def _statement_value(frame: pd.DataFrame, fiscal_date: Any, names: tuple[str, ...]) -> float | None:
    for name in names:
        if name in frame.index and fiscal_date in frame.columns:
            return _nullable_number(frame.at[name, fiscal_date])
    return None


class YahooFinanceProvider:
    """Replaceable free provider; Yahoo data has no uptime or point-in-time guarantee."""

    name = "Yahoo Finance / yfinance"

    def fetch_market_data(
        self, tickers: list[str], start: date, end: date, interval: str = "1d"
    ) -> ProviderResponse:
        fetched_at = datetime.now(UTC)
        raw = yf.download(
            tickers=sorted(set(tickers)),
            start=start.isoformat(),
            end=end.isoformat(),
            interval=interval,
            auto_adjust=False,
            actions=False,
            group_by="ticker",
            threads=True,
            progress=False,
            timeout=15,
        )
        if raw.empty:
            raise RuntimeError("Yahoo Finance returned no market data")

        frames: list[pd.DataFrame] = []
        multiple = isinstance(raw.columns, pd.MultiIndex)
        for ticker in sorted(set(tickers)):
            if multiple:
                if ticker not in raw.columns.get_level_values(0):
                    continue
                frame = raw[ticker].copy()
            else:
                frame = raw.copy()
            if frame.empty:
                continue
            frame = frame.reset_index()
            frame.columns = [
                str(column).strip().lower().replace(" ", "_") for column in frame.columns
            ]
            frame["ticker"] = ticker
            frame["currency"] = (
                "GBp" if ticker.endswith(".L") else ("EUR" if ticker.endswith(".DE") else "USD")
            )
            frame["source"] = self.name
            frame["fetched_at"] = fetched_at.isoformat()
            frame = frame.rename(columns={"adj_close": "adjusted_close"})
            if "adjusted_close" not in frame and "close" in frame:
                frame["adjusted_close"] = frame["close"]
            frames.append(frame)
        if not frames:
            raise RuntimeError("Yahoo Finance returned no usable ticker series")
        normalized = pd.concat(frames, ignore_index=True)
        columns = [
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
        ]
        return ProviderResponse(normalized.reindex(columns=columns), self.name, fetched_at)

    def fetch_profiles(self, tickers: list[str]) -> ProviderResponse:
        fetched_at = datetime.now(UTC)
        rows: list[dict[str, Any]] = []
        for ticker in sorted(set(tickers)):
            info = yf.Ticker(ticker).get_info()
            if not info:
                continue
            rows.append(
                {
                    "ticker": ticker,
                    "name": info.get("longName") or info.get("shortName") or ticker,
                    "quote_type": (info.get("quoteType") or "UNKNOWN").upper(),
                    "category": info.get("category"),
                    "fund_family": info.get("fundFamily"),
                    "market_cap": _nullable_number(info.get("marketCap")),
                    "total_assets": _nullable_number(info.get("totalAssets")),
                    "nav_price": _nullable_number(info.get("navPrice")),
                    "fund_yield": _nullable_number(info.get("yield")),
                    "trailing_pe": _nullable_number(info.get("trailingPE")),
                    "forward_pe": _nullable_number(info.get("forwardPE")),
                    "ev_revenue": _nullable_number(info.get("enterpriseToRevenue")),
                    "ev_ebitda": _nullable_number(info.get("enterpriseToEbitda")),
                    "profit_margin": _nullable_number(info.get("profitMargins")),
                    "operating_margin": _nullable_number(info.get("operatingMargins")),
                    "revenue_growth": _nullable_number(info.get("revenueGrowth")),
                    "beta": _nullable_number(info.get("beta")),
                    "beta_3y": _nullable_number(info.get("beta3Year")),
                    "currency": info.get("financialCurrency") or info.get("currency"),
                    "source": self.name,
                    "fetched_at": fetched_at.isoformat(),
                }
            )
        if not rows:
            raise RuntimeError("Yahoo Finance returned no profiles")
        return ProviderResponse(rows, self.name, fetched_at)

    def fetch_statements(self, tickers: list[str]) -> ProviderResponse:
        fetched_at = datetime.now(UTC)
        rows: list[dict[str, Any]] = []
        for symbol in sorted(set(tickers)):
            ticker = yf.Ticker(symbol)
            income = ticker.income_stmt
            balance = ticker.balance_sheet
            if income.empty:
                continue
            for fiscal_date in income.columns:
                shares = _statement_value(
                    income, fiscal_date, ("Diluted Average Shares", "Basic Average Shares")
                )
                rows.append(
                    {
                        "date": pd.Timestamp(fiscal_date).date().isoformat(),
                        "ticker": symbol,
                        "period_type": "annual",
                        "fiscal_year": pd.Timestamp(fiscal_date).year,
                        "fiscal_quarter": None,
                        "fiscal_period": "FY",
                        "revenue": _statement_value(
                            income, fiscal_date, ("Total Revenue", "Operating Revenue")
                        ),
                        "ebitda": _statement_value(
                            income, fiscal_date, ("EBITDA", "Normalized EBITDA")
                        ),
                        "ebit": _statement_value(income, fiscal_date, ("EBIT", "Operating Income")),
                        "net_income": _statement_value(
                            income, fiscal_date, ("Net Income", "Net Income Common Stockholders")
                        ),
                        "diluted_average_shares": shares,
                        "ordinary_shares": _statement_value(
                            balance, fiscal_date, ("Ordinary Shares Number", "Share Issued")
                        ),
                        "total_debt": _statement_value(balance, fiscal_date, ("Total Debt",)),
                        "cash": _statement_value(
                            balance,
                            fiscal_date,
                            (
                                "Cash Cash Equivalents And Short Term Investments",
                                "Cash And Cash Equivalents",
                            ),
                        ),
                        "currency": "GBP"
                        if symbol.endswith(".L")
                        else ("EUR" if symbol.endswith(".DE") else "USD"),
                        "source": self.name,
                        "fetched_at": fetched_at.isoformat(),
                    }
                )
        if not rows:
            raise RuntimeError("Yahoo Finance returned no annual statements")
        return ProviderResponse(rows, self.name, fetched_at)

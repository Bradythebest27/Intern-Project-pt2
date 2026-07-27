from __future__ import annotations

from datetime import date
from typing import Any, cast

import numpy as np
import pandas as pd

from ..constants import BASELINE_END, BASELINE_START, STRUCTURAL_BREAK, TRADING_DAYS


def prepare_price_matrix(
    market_data: pd.DataFrame,
    tickers: list[str] | None = None,
    *,
    price_column: str = "adjusted_close",
) -> pd.DataFrame:
    """Normalize long-form prices and forward-fill only after each first observation."""
    if market_data.empty or price_column not in market_data.columns:
        return pd.DataFrame(dtype=float)
    required = {"date", "ticker", price_column}
    if missing := required.difference(market_data.columns):
        raise ValueError(f"market data missing columns: {sorted(missing)}")
    frame = market_data.loc[:, ["date", "ticker", price_column]].copy()
    frame["date"] = pd.to_datetime(frame["date"], errors="coerce")
    frame[price_column] = pd.to_numeric(frame[price_column], errors="coerce")
    frame.loc[frame[price_column] <= 0, price_column] = np.nan
    frame = frame.dropna(subset=["date"])
    if tickers:
        frame = frame[frame["ticker"].isin(tickers)]
    matrix = (
        frame.sort_values("date")
        .drop_duplicates(["date", "ticker"], keep="last")
        .pivot(index="date", columns="ticker", values=price_column)
        .sort_index()
    )
    matrix = matrix.dropna(axis=1, how="all")
    # pandas ffill intentionally leaves leading NaNs untouched; backfill is never used.
    return matrix.ffill()


def daily_returns(prices: pd.Series | pd.DataFrame) -> pd.Series | pd.DataFrame:
    if prices.empty:
        return prices.copy()
    return prices.pct_change(fill_method=None)


def indexed_performance(prices: pd.Series | pd.DataFrame) -> pd.Series | pd.DataFrame:
    """Rebase every series to exactly 100 at its first valid selected-window value."""
    if prices.empty:
        return prices.copy()
    if isinstance(prices, pd.Series):
        valid = prices.dropna()
        series_result = pd.Series(np.nan, index=prices.index, name=prices.name, dtype=float)
        if valid.empty or valid.iloc[0] <= 0:
            return series_result
        series_result.loc[valid.index] = 100.0 * valid / float(valid.iloc[0])
        series_result.loc[valid.index[0]] = 100.0
        return series_result
    frame_result = pd.DataFrame(index=prices.index)
    for column in prices.columns:
        indexed_column = indexed_performance(prices[column])
        if not isinstance(indexed_column, pd.Series):
            raise TypeError("A price column must produce an indexed series")
        frame_result[column] = indexed_column
    return frame_result


def cumulative_wealth(returns: pd.Series) -> pd.Series:
    valid = pd.to_numeric(returns, errors="coerce").dropna()
    if valid.empty:
        return pd.Series(dtype=float, name=returns.name)
    return (1.0 + valid).cumprod()


def drawdown_series(returns: pd.Series) -> pd.Series:
    wealth = cumulative_wealth(returns)
    if wealth.empty:
        return wealth
    return wealth / wealth.cummax() - 1.0


def performance_metrics(
    prices_or_returns: pd.Series, *, is_returns: bool = False
) -> dict[str, float | int | None]:
    if prices_or_returns.empty:
        return _empty_metrics()
    values = cast(pd.Series, pd.to_numeric(prices_or_returns, errors="coerce"))
    if is_returns:
        returns = values.dropna()
    else:
        prices = values.where(values > 0).dropna()
        returns = prices.pct_change(fill_method=None).dropna()
    returns = returns.replace([np.inf, -np.inf], np.nan).dropna()
    observations = int(returns.shape[0])
    if observations == 0:
        return _empty_metrics()
    return_values = returns.to_numpy(dtype=float)
    total_return = float(np.prod(1.0 + return_values) - 1.0)
    years = observations / TRADING_DAYS
    annualized_return: float | None
    if years <= 0 or total_return <= -1:
        annualized_return = None
    else:
        annualized_return = float((1.0 + total_return) ** (1.0 / years) - 1.0)
    daily_std = float(returns.std(ddof=1)) if observations > 1 else 0.0
    annualized_volatility = daily_std * np.sqrt(TRADING_DAYS)
    sharpe_proxy = (
        annualized_return / annualized_volatility
        if annualized_return is not None and annualized_volatility > 0
        else None
    )
    drawdowns = drawdown_series(returns)
    maximum_drawdown = float(drawdowns.min()) if not drawdowns.empty else None
    return {
        "observations": observations,
        "years": float(years),
        "total_return": total_return,
        "annualized_return": annualized_return,
        "annualized_volatility": float(annualized_volatility),
        "sharpe_proxy": float(sharpe_proxy) if sharpe_proxy is not None else None,
        "max_drawdown": maximum_drawdown,
    }


def _empty_metrics() -> dict[str, float | int | None]:
    return {
        "observations": 0,
        "years": None,
        "total_return": None,
        "annualized_return": None,
        "annualized_volatility": None,
        "sharpe_proxy": None,
        "max_drawdown": None,
    }


def period_slice(series: pd.Series, start: date, end: date | None = None) -> pd.Series:
    index = pd.to_datetime(series.index)
    mask = index >= pd.Timestamp(start)
    if end is not None:
        mask &= index <= pd.Timestamp(end)
    return series.loc[mask]


def regime_metrics(
    prices: pd.DataFrame, tickers: list[str], benchmark: str
) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    benchmark_post = (
        performance_metrics(period_slice(prices[benchmark], STRUCTURAL_BREAK))
        if benchmark in prices
        else _empty_metrics()
    )
    benchmark_post_return = benchmark_post["annualized_return"]
    for ticker in tickers:
        if ticker not in prices:
            rows.append(
                {
                    "ticker": ticker,
                    "pre_covid": _empty_metrics(),
                    "post_2022": _empty_metrics(),
                    "return_regime_shift": None,
                    "volatility_regime_shift": None,
                    "post_2022_excess_return": None,
                }
            )
            continue
        pre = performance_metrics(period_slice(prices[ticker], BASELINE_START, BASELINE_END))
        post = performance_metrics(period_slice(prices[ticker], STRUCTURAL_BREAK))
        pre_return = pre["annualized_return"]
        post_return = post["annualized_return"]
        pre_vol = pre["annualized_volatility"]
        post_vol = post["annualized_volatility"]
        rows.append(
            {
                "ticker": ticker,
                "pre_covid": pre,
                "post_2022": post,
                "return_regime_shift": (
                    float(post_return - pre_return)
                    if post_return is not None and pre_return is not None
                    else None
                ),
                "volatility_regime_shift": (
                    float(post_vol - pre_vol)
                    if post_vol is not None and pre_vol is not None
                    else None
                ),
                "post_2022_excess_return": (
                    float(post_return - benchmark_post_return)
                    if post_return is not None and benchmark_post_return is not None
                    else None
                ),
            }
        )
    return rows


def rolling_benchmark_diagnostics(
    prices: pd.DataFrame, ticker: str, benchmark: str, window: int = 63
) -> pd.DataFrame:
    if ticker not in prices or benchmark not in prices:
        return pd.DataFrame(columns=["correlation", "beta"])
    returns = daily_returns(prices[[ticker, benchmark]]).dropna()
    if returns.empty:
        return pd.DataFrame(columns=["correlation", "beta"])
    covariance = (
        returns[ticker].rolling(window, min_periods=max(10, window // 2)).cov(returns[benchmark])
    )
    variance = returns[benchmark].rolling(window, min_periods=max(10, window // 2)).var()
    return pd.DataFrame(
        {
            "correlation": returns[ticker]
            .rolling(window, min_periods=max(10, window // 2))
            .corr(returns[benchmark]),
            "beta": covariance.div(variance.where(variance != 0)),
        }
    )

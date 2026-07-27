from __future__ import annotations

from datetime import date
from typing import Any

import numpy as np
import pandas as pd

from .prices import daily_returns


def map_event_session(
    index: pd.DatetimeIndex, event_date: date | str | pd.Timestamp
) -> pd.Timestamp | None:
    if index.empty:
        return None
    event_timestamp = pd.Timestamp(event_date).normalize()
    location = int(index.searchsorted(event_timestamp, side="left"))
    return index[location] if location < len(index) else None


def event_study_for_series(
    contractor_prices: pd.Series,
    benchmark_prices: pd.Series,
    events: list[dict[str, Any]],
    window: int,
) -> dict[str, Any]:
    if window < 1:
        raise ValueError("window must be positive")
    aligned_prices = pd.concat(
        [contractor_prices.rename("contractor"), benchmark_prices.rename("benchmark")], axis=1
    ).dropna()
    returns = daily_returns(aligned_prices).dropna()
    abnormal = returns["contractor"] - returns["benchmark"]
    index = pd.DatetimeIndex(abnormal.index).sort_values()
    abnormal = abnormal.reindex(index)
    results: list[dict[str, Any]] = []
    terminal_values: list[float] = []

    for event in events:
        mapped = map_event_session(index, event["date"])
        if mapped is None:
            results.append(_unavailable_event(event, "No trading session on or after event date"))
            continue
        position = int(index.get_indexer(pd.DatetimeIndex([mapped]))[0])
        if position < 0:
            results.append(_unavailable_event(event, "Mapped session was not found in returns"))
            continue
        start = max(0, position - window)
        stop = min(len(index) - 1, position + window)
        offsets = list(range(start - position, stop - position + 1))
        values = abnormal.iloc[start : stop + 1]
        car = values.cumsum()
        complete = (
            start == position - window and stop == position + window and not values.isna().any()
        )
        terminal_car = float(car.iloc[-1]) if complete else None
        if terminal_car is not None:
            terminal_values.append(terminal_car)
        results.append(
            {
                **event,
                "date": str(event["date"]),
                "mapped_session": mapped.date().isoformat(),
                "complete": bool(complete),
                "warning": None if complete else "Insufficient pre- or post-event trading sessions",
                "terminal_car": terminal_car,
                "curve": [
                    {
                        "offset": int(offset),
                        "date": timestamp.date().isoformat(),
                        "abnormal_return": float(abnormal_value),
                        "car": float(car_value),
                    }
                    for offset, timestamp, abnormal_value, car_value in zip(
                        offsets, values.index, values.to_numpy(), car.to_numpy(), strict=True
                    )
                ],
            }
        )

    terminal = np.asarray(terminal_values, dtype=float)
    return {
        "events": results,
        "summary": {
            "complete_events": int(terminal.size),
            "total_events": len(events),
            "mean_terminal_car": float(terminal.mean()) if terminal.size else None,
            "mean_absolute_terminal_car": float(np.abs(terminal).mean()) if terminal.size else None,
            "positive_event_hit_rate": float((terminal > 0).mean()) if terminal.size else None,
        },
    }


def event_study(
    prices: pd.DataFrame,
    tickers: list[str],
    benchmark: str,
    events: list[dict[str, Any]],
    window: int,
) -> dict[str, Any]:
    if benchmark not in prices:
        return {"benchmark": benchmark, "window": window, "tickers": [], "heatmap": []}
    ticker_results: list[dict[str, Any]] = []
    heatmap: list[dict[str, Any]] = []
    for ticker in tickers:
        if ticker not in prices:
            ticker_results.append(
                {
                    "ticker": ticker,
                    "events": [],
                    "summary": {
                        "complete_events": 0,
                        "total_events": len(events),
                        "mean_terminal_car": None,
                        "mean_absolute_terminal_car": None,
                        "positive_event_hit_rate": None,
                    },
                }
            )
            continue
        result = event_study_for_series(prices[ticker], prices[benchmark], events, window)
        ticker_results.append({"ticker": ticker, **result})
        for event_result in result["events"]:
            heatmap.append(
                {
                    "ticker": ticker,
                    "event": event_result["event"],
                    "date": event_result["date"],
                    "terminal_car": event_result["terminal_car"],
                    "complete": event_result["complete"],
                }
            )
    return {"benchmark": benchmark, "window": window, "tickers": ticker_results, "heatmap": heatmap}


def _unavailable_event(event: dict[str, Any], warning: str) -> dict[str, Any]:
    return {
        **event,
        "date": str(event["date"]),
        "mapped_session": None,
        "complete": False,
        "warning": warning,
        "terminal_car": None,
        "curve": [],
    }

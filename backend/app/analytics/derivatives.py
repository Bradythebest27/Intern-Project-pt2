from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from ..constants import TRADING_DAYS


def momentum_label(velocity: float | None, acceleration: float | None) -> str:
    if velocity is None or acceleration is None or not np.isfinite([velocity, acceleration]).all():
        return "Insufficient data"
    if velocity > 0 and acceleration > 0:
        return "Momentum improving"
    if velocity > 0 and acceleration < 0:
        return "Momentum fading"
    if velocity < 0 and acceleration > 0:
        return "Downtrend stabilizing"
    if velocity < 0 and acceleration < 0:
        return "Selling pressure increasing"
    return "Momentum neutral"


def derivative_diagnostics(
    prices: pd.Series, lookback: int = 63, smoothing_window: int = 63
) -> dict[str, Any]:
    if not 21 <= lookback <= 126:
        raise ValueError("lookback must be between 21 and 126")
    if not 5 <= smoothing_window <= 126:
        raise ValueError("smoothing_window must be between 5 and 126")
    clean = pd.to_numeric(prices, errors="coerce").where(lambda values: values > 0).dropna()
    if clean.size < 3:
        return {"summary": _empty_summary(), "series": []}

    log_price = np.log(clean)
    velocity = log_price.diff()
    acceleration = velocity.diff()
    jerk = acceleration.diff()
    min_lookback = max(5, lookback // 2)
    min_smoothing = max(3, smoothing_window // 3)
    rolling_velocity = velocity.rolling(lookback, min_periods=min_lookback).mean() * TRADING_DAYS
    rolling_acceleration = (
        acceleration.rolling(lookback, min_periods=min_lookback).mean() * TRADING_DAYS
    )
    rolling_volatility = velocity.rolling(lookback, min_periods=min_lookback).std(ddof=1) * np.sqrt(
        TRADING_DAYS
    )
    smoothed_velocity = rolling_velocity.rolling(smoothing_window, min_periods=min_smoothing).mean()
    smoothed_acceleration = rolling_acceleration.rolling(
        smoothing_window, min_periods=min_smoothing
    ).mean()

    latest_velocity = _last_finite(smoothed_velocity)
    latest_acceleration = _last_finite(smoothed_acceleration)
    raw_acceleration = _last_finite(acceleration)
    acceleration_std = float(acceleration.dropna().std(ddof=1)) if acceleration.count() > 1 else 0.0
    acceleration_z = (
        float(raw_acceleration / acceleration_std)
        if raw_acceleration is not None and acceleration_std > 0
        else None
    )
    latest_volatility = _last_finite(rolling_volatility)
    trend_quality = (
        float(latest_velocity / latest_volatility)
        if latest_velocity is not None and latest_volatility is not None and latest_volatility > 0
        else None
    )
    jerk_clean = jerk.dropna()
    jerk_volatility = (
        float(jerk_clean.std(ddof=1) * np.sqrt(TRADING_DAYS)) if jerk_clean.size > 1 else None
    )
    series = pd.DataFrame(
        {
            "price": clean,
            "velocity": velocity,
            "acceleration": acceleration,
            "jerk": jerk,
            "rolling_velocity": rolling_velocity,
            "rolling_acceleration": rolling_acceleration,
            "rolling_volatility": rolling_volatility,
            "smoothed_velocity": smoothed_velocity,
            "smoothed_acceleration": smoothed_acceleration,
        }
    )
    return {
        "summary": {
            "latest_velocity": latest_velocity,
            "latest_acceleration": latest_acceleration,
            "acceleration_z_score": acceleration_z,
            "trend_quality": trend_quality,
            "jerk_volatility": jerk_volatility,
            "interpretation": momentum_label(latest_velocity, latest_acceleration),
            "observations": int(clean.size),
        },
        "series": [
            {
                "date": pd.Timestamp(str(index)).date().isoformat(),
                **{
                    column: (float(value) if pd.notna(value) and np.isfinite(value) else None)
                    for column, value in row.items()
                },
            }
            for index, row in series.iterrows()
        ],
    }


def _last_finite(series: pd.Series) -> float | None:
    clean = series.replace([np.inf, -np.inf], np.nan).dropna()
    return float(clean.iloc[-1]) if not clean.empty else None


def _empty_summary() -> dict[str, Any]:
    return {
        "latest_velocity": None,
        "latest_acceleration": None,
        "acceleration_z_score": None,
        "trend_quality": None,
        "jerk_volatility": None,
        "interpretation": "Insufficient data",
        "observations": 0,
    }

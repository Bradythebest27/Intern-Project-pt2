from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

COMPONENT_COLUMNS = {
    "return_heat": "post_2022_excess_return",
    "regime_shift_heat": "return_regime_shift",
    "event_sensitivity": "mean_absolute_terminal_car",
    "backlog_support": "backlog_to_revenue",
}

WEIGHTS = {
    "return_heat": 0.22,
    "regime_shift_heat": 0.14,
    "valuation_richness": 0.20,
    "event_sensitivity": 0.14,
    "derivative_heat": 0.12,
    "backlog_support": -0.10,
    "quality_support": -0.08,
}


def percentile_with_neutral(values: pd.Series) -> tuple[pd.Series, pd.Series]:
    numeric = pd.to_numeric(values, errors="coerce")
    available = numeric.notna()
    percentile = pd.Series(50.0, index=values.index, dtype=float)
    if available.sum() == 1:
        percentile.loc[available] = 50.0
    elif available.sum() > 1:
        percentile.loc[available] = numeric.loc[available].rank(method="average", pct=True) * 100.0
    return percentile, available


def action_band(score: float | None) -> str:
    if score is None or not np.isfinite(score):
        return "Insufficient Data"
    if score < 42:
        return "Selective Buy Watchlist"
    if score < 68:
        return "Hold / Fairly Priced"
    return "Avoid Chasing"


def aggregate_verdict(scores: list[float | None]) -> str:
    usable = np.asarray(
        [score for score in scores if score is not None and np.isfinite(score)], dtype=float
    )
    if not usable.size:
        return "Insufficient Data"
    median = float(np.median(usable))
    if median >= 68:
        return "Avoid Chasing / Wait for Margin of Safety"
    if median >= 42:
        return "Hold / Selective Entry Only"
    return "Constructive / Selective Buy"


def score_contractors(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if not records:
        return []
    frame = pd.DataFrame(records).set_index("ticker", drop=False)
    availability: dict[str, pd.Series] = {}
    components = pd.DataFrame(index=frame.index)

    for component, source in COMPONENT_COLUMNS.items():
        source_values = frame[source] if source in frame else pd.Series(np.nan, index=frame.index)
        components[component], availability[component] = percentile_with_neutral(source_values)

    forward_pe = frame.get("forward_pe", pd.Series(np.nan, index=frame.index))
    current_ev = frame.get("ev_ebitda", pd.Series(np.nan, index=frame.index))
    historical_pe = frame.get("pe_premium_to_history", pd.Series(np.nan, index=frame.index))
    historical_ev = frame.get("ev_ebitda_premium_to_history", pd.Series(np.nan, index=frame.index))
    valuation_input_pe = historical_pe.where(historical_pe.notna(), forward_pe)
    valuation_input_ev = historical_ev.where(historical_ev.notna(), current_ev)
    pe_percentile, pe_available = percentile_with_neutral(valuation_input_pe)
    ev_percentile, ev_available = percentile_with_neutral(valuation_input_ev)
    valuation_count = pe_available.astype(int) + ev_available.astype(int)
    components["valuation_richness"] = (
        (pe_percentile.where(pe_available, 0) + ev_percentile.where(ev_available, 0))
        .div(valuation_count.where(valuation_count > 0))
        .fillna(50.0)
    )
    availability["valuation_richness"] = valuation_count > 0

    velocity_pct, velocity_available = percentile_with_neutral(
        frame.get("latest_velocity", pd.Series(np.nan, index=frame.index))
    )
    abs_acceleration = pd.to_numeric(
        frame.get("acceleration_z_score", pd.Series(np.nan, index=frame.index)), errors="coerce"
    ).abs()
    acceleration_pct, acceleration_available = percentile_with_neutral(abs_acceleration)
    components["derivative_heat"] = 0.55 * velocity_pct + 0.45 * acceleration_pct
    availability["derivative_heat"] = velocity_available | acceleration_available

    operating_pct, operating_available = percentile_with_neutral(
        frame.get("effective_operating_margin", pd.Series(np.nan, index=frame.index))
    )
    growth_pct, growth_available = percentile_with_neutral(
        frame.get("effective_revenue_growth", pd.Series(np.nan, index=frame.index))
    )
    quality_count = operating_available.astype(int) + growth_available.astype(int)
    components["quality_support"] = (
        (operating_pct.where(operating_available, 0) + growth_pct.where(growth_available, 0))
        .div(quality_count.where(quality_count > 0))
        .fillna(50.0)
    )
    availability["quality_support"] = quality_count > 0

    weighted = pd.Series(10.0, index=frame.index)
    for component, weight in WEIGHTS.items():
        weighted += components[component] * weight
    scores = weighted.clip(0.0, 100.0)

    results: list[dict[str, Any]] = []
    for ticker in frame.index:
        available_components = sum(bool(availability[name].loc[ticker]) for name in WEIGHTS)
        component_values = {name: float(components.loc[ticker, name]) for name in WEIGHTS}
        contributions = {
            name: float(components.loc[ticker, name] * weight) for name, weight in WEIGHTS.items()
        }
        score = float(scores.loc[ticker])
        missing = [name for name in WEIGHTS if not bool(availability[name].loc[ticker])]
        results.append(
            {
                **frame.loc[ticker].to_dict(),
                "ticker": ticker,
                "score": score,
                "action": action_band(score),
                "coverage": available_components / len(WEIGHTS),
                "available_components": available_components,
                "missing_components": missing,
                "components": component_values,
                "contributions": contributions,
                "base_constant": 10.0,
            }
        )
    return sorted(results, key=lambda row: row["score"], reverse=True)

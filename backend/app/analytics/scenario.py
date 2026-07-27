from __future__ import annotations

from typing import Any

import numpy as np

DEFAULT_ADJUSTMENTS = {"de-escalation": -0.04, "base": 0.0, "escalation": 0.04}


def indexed_outcome(annual_return: float, adjustment: float, years: int) -> tuple[float, float]:
    scenario_return = max(-0.95, annual_return + adjustment)
    return scenario_return, float(100.0 * (1.0 + scenario_return) ** years)


def scenario_analysis(
    annual_returns: dict[str, float | None],
    annual_volatility: dict[str, float | None],
    *,
    selected_scenario: str = "base",
    manual_adjustment: float = 0.0,
    years: int = 3,
    monte_carlo: bool = False,
    simulations: int = 2000,
    seed: int = 42,
) -> dict[str, Any]:
    if selected_scenario not in DEFAULT_ADJUSTMENTS:
        raise ValueError("unknown scenario")
    if not -0.10 <= manual_adjustment <= 0.10:
        raise ValueError("manual adjustment must be between -10 and +10 percentage points")
    if not 1 <= years <= 10:
        raise ValueError("years must be between 1 and 10")
    rows: list[dict[str, Any]] = []
    for ticker, base_return in annual_returns.items():
        scenario_values: dict[str, Any] = {}
        for name, default_adjustment in DEFAULT_ADJUSTMENTS.items():
            if base_return is None or not np.isfinite(base_return):
                scenario_values[name] = {
                    "adjustment": default_adjustment + manual_adjustment,
                    "annual_return": None,
                    "indexed_outcome": None,
                }
                continue
            scenario_return, outcome = indexed_outcome(
                float(base_return), default_adjustment + manual_adjustment, years
            )
            scenario_values[name] = {
                "adjustment": default_adjustment + manual_adjustment,
                "annual_return": scenario_return,
                "indexed_outcome": outcome,
            }
        row: dict[str, Any] = {
            "ticker": ticker,
            "base_annual_return": base_return,
            "scenarios": scenario_values,
        }
        if monte_carlo and base_return is not None:
            row["monte_carlo"] = monte_carlo_outcomes(
                float(base_return),
                annual_volatility.get(ticker),
                DEFAULT_ADJUSTMENTS[selected_scenario] + manual_adjustment,
                years,
                simulations,
                seed + sum(ord(character) for character in ticker),
            )
        rows.append(row)
    return {
        "selected_scenario": selected_scenario,
        "manual_adjustment": manual_adjustment,
        "years": years,
        "rows": rows,
        "disclaimer": "Sensitivity analysis, not a forecast. Returns are compounded from historical regime estimates.",
    }


def monte_carlo_outcomes(
    annual_return: float,
    annual_volatility: float | None,
    adjustment: float,
    years: int,
    simulations: int,
    seed: int,
) -> dict[str, Any] | None:
    if annual_volatility is None or annual_volatility < 0 or not np.isfinite(annual_volatility):
        return None
    rng = np.random.default_rng(seed)
    expected = max(-0.95, annual_return + adjustment)
    sessions = years * 252
    daily_mu = np.log1p(expected) / 252
    daily_sigma = float(annual_volatility) / np.sqrt(252)
    shocks = rng.normal(daily_mu - 0.5 * daily_sigma**2, daily_sigma, (simulations, sessions))
    terminal = 100.0 * np.exp(shocks.sum(axis=1))
    percentiles = np.percentile(terminal, [5, 25, 50, 75, 95])
    return {
        "seed": seed,
        "simulations": simulations,
        "assumption": "Independent lognormal daily returns using post-2022 annualized volatility.",
        "p05": float(percentiles[0]),
        "p25": float(percentiles[1]),
        "p50": float(percentiles[2]),
        "p75": float(percentiles[3]),
        "p95": float(percentiles[4]),
    }

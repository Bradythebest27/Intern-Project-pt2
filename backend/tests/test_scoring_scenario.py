from __future__ import annotations

import pytest

from app.analytics.derivatives import derivative_diagnostics, momentum_label
from app.analytics.scenario import indexed_outcome, scenario_analysis
from app.analytics.scoring import action_band, aggregate_verdict, score_contractors


def _score_record(ticker: str, value: float, *, missing: bool = False) -> dict[str, object]:
    available = None if missing else value
    return {
        "ticker": ticker,
        "post_2022_excess_return": available,
        "return_regime_shift": available,
        "mean_absolute_terminal_car": available,
        "backlog_to_revenue": available,
        "forward_pe": available,
        "ev_ebitda": available,
        "pe_premium_to_history": None,
        "ev_ebitda_premium_to_history": None,
        "latest_velocity": available,
        "acceleration_z_score": available,
        "effective_operating_margin": available,
        "effective_revenue_growth": available,
    }


def test_score_contractors_is_cross_sectional_and_bounded() -> None:
    rows = score_contractors([_score_record("LOW", 1), _score_record("HIGH", 10)])
    by_ticker = {row["ticker"]: row for row in rows}
    assert 0 <= by_ticker["LOW"]["score"] <= 100
    assert 0 <= by_ticker["HIGH"]["score"] <= 100
    assert (
        by_ticker["LOW"]["components"]["return_heat"]
        < by_ticker["HIGH"]["components"]["return_heat"]
    )


def test_missing_score_components_are_neutral_and_reduce_coverage() -> None:
    row = score_contractors([_score_record("A", 1, missing=True)])[0]
    assert row["coverage"] == 0
    assert row["score"] == pytest.approx(42.0)
    assert all(value == 50 for value in row["components"].values())


@pytest.mark.parametrize(
    ("score", "expected"),
    [(41.99, "Selective Buy Watchlist"), (42, "Hold / Fairly Priced"), (68, "Avoid Chasing")],
)
def test_action_bands(score: float, expected: str) -> None:
    assert action_band(score) == expected


def test_aggregate_verdict_uses_median() -> None:
    assert aggregate_verdict([20, 30, 90]) == "Constructive / Selective Buy"
    assert aggregate_verdict([42, 50, 67]) == "Hold / Selective Entry Only"


def test_scenario_floor_and_compounding() -> None:
    annual_return, outcome = indexed_outcome(-0.99, -0.1, 2)
    assert annual_return == -0.95
    assert outcome == pytest.approx(0.25)


def test_monte_carlo_is_deterministic_for_fixed_seed() -> None:
    kwargs = dict(
        annual_returns={"LMT": 0.1},
        annual_volatility={"LMT": 0.2},
        selected_scenario="base",
        years=2,
        monte_carlo=True,
        simulations=250,
        seed=7,
    )
    first = scenario_analysis(**kwargs)
    second = scenario_analysis(**kwargs)
    assert first["rows"][0]["monte_carlo"] == second["rows"][0]["monte_carlo"]


def test_scenario_preserves_missing_return() -> None:
    result = scenario_analysis({"A": None}, {"A": None})
    assert result["rows"][0]["scenarios"]["base"]["indexed_outcome"] is None


def test_derivative_labels_are_deterministic() -> None:
    assert momentum_label(0.1, 0.2) == "Momentum improving"
    assert momentum_label(0.1, -0.2) == "Momentum fading"
    assert momentum_label(None, 0.2) == "Insufficient data"


def test_derivative_diagnostics_rejects_unbounded_windows() -> None:
    import pandas as pd

    with pytest.raises(ValueError, match="lookback"):
        derivative_diagnostics(pd.Series([1, 2, 3]), lookback=200)

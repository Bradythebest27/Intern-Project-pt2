from __future__ import annotations

from datetime import date

import numpy as np
import pandas as pd
import pytest

from app.analytics.events import event_study_for_series, map_event_session
from app.analytics.prices import (
    indexed_performance,
    performance_metrics,
    prepare_price_matrix,
    regime_metrics,
)


def test_prepare_price_matrix_preserves_leading_missingness() -> None:
    market = pd.DataFrame(
        {
            "date": ["2022-01-03", "2022-01-04", "2022-01-03", "2022-01-04"],
            "ticker": ["A", "A", "B", "B"],
            "adjusted_close": [10.0, 11.0, np.nan, 20.0],
        }
    )
    matrix = prepare_price_matrix(market, ["A", "B"])
    assert np.isnan(matrix.loc[pd.Timestamp("2022-01-03"), "B"])
    assert matrix.loc[pd.Timestamp("2022-01-04"), "B"] == 20.0


def test_prepare_price_matrix_rejects_non_positive_prices() -> None:
    market = pd.DataFrame(
        {"date": ["2022-01-03", "2022-01-04"], "ticker": ["A", "A"], "adjusted_close": [0, 5]}
    )
    matrix = prepare_price_matrix(market)
    assert np.isnan(matrix.iloc[0, 0])
    assert matrix.iloc[1, 0] == 5


def test_indexed_performance_rebases_first_valid_value() -> None:
    series = pd.Series([np.nan, 5.0, 7.5], index=pd.date_range("2022-01-03", periods=3))
    indexed = indexed_performance(series)
    assert isinstance(indexed, pd.Series)
    assert np.isnan(indexed.iloc[0])
    assert indexed.iloc[1] == 100.0
    assert indexed.iloc[2] == 150.0


def test_performance_metrics_handles_total_loss_without_infinite_annualization() -> None:
    returns = pd.Series([-1.0])
    metrics = performance_metrics(returns, is_returns=True)
    assert metrics["total_return"] == -1.0
    assert metrics["annualized_return"] is None


def test_regime_metrics_excludes_covid_period_and_uses_selected_benchmark() -> None:
    index = pd.to_datetime(["2017-01-03", "2019-12-31", "2020-06-01", "2022-02-24", "2023-02-24"])
    prices = pd.DataFrame(
        {
            "A": [100.0, 110.0, 1000.0, 100.0, 120.0],
            "SPY": [100.0, 105.0, 1.0, 100.0, 110.0],
            "ITA": [100.0, 105.0, 1.0, 100.0, 115.0],
        },
        index=index,
    )
    spy = regime_metrics(prices, ["A"], "SPY")[0]
    ita = regime_metrics(prices, ["A"], "ITA")[0]
    assert spy["pre_covid"]["observations"] == 1
    assert spy["post_2022_excess_return"] != ita["post_2022_excess_return"]


def test_map_event_session_moves_weekend_to_next_session() -> None:
    index = pd.DatetimeIndex(pd.to_datetime(["2023-10-06", "2023-10-09", "2023-10-10"]))
    assert map_event_session(index, date(2023, 10, 7)) == pd.Timestamp("2023-10-09")


def test_event_study_subtracts_benchmark_and_marks_complete_window() -> None:
    index = pd.bdate_range("2023-01-02", periods=9)
    benchmark = pd.Series(100 * (1.01 ** np.arange(9)), index=index)
    contractor = pd.Series(100 * (1.02 ** np.arange(9)), index=index)
    result = event_study_for_series(
        contractor,
        benchmark,
        [{"date": index[4].date(), "event": "Test", "category": "Test"}],
        2,
    )
    event = result["events"][0]
    assert event["complete"] is True
    assert event["terminal_car"] == pytest.approx(5 * (0.02 - 0.01), rel=1e-6)
    assert [point["offset"] for point in event["curve"]] == [-2, -1, 0, 1, 2]


def test_event_study_does_not_emit_terminal_car_for_incomplete_window() -> None:
    index = pd.bdate_range("2023-01-02", periods=5)
    result = event_study_for_series(
        pd.Series(range(100, 105), index=index),
        pd.Series(range(100, 105), index=index),
        [{"date": index[-1].date(), "event": "End", "category": "Test"}],
        2,
    )
    assert result["events"][0]["complete"] is False
    assert result["events"][0]["terminal_car"] is None

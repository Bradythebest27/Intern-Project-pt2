from __future__ import annotations

from typing import Any

import pytest


def test_health_and_security_headers(client: Any) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["mode"] == "demo"
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["X-Frame-Options"] == "DENY"
    assert response.headers["X-Request-ID"]
    assert "Not investment advice" in response.json()["disclaimer"]


@pytest.mark.parametrize(
    "path",
    [
        "/api/universe",
        "/api/defense-budgets",
        "/api/fundamentals?tickers=LMT,RTX",
        "/api/data-quality?tickers=LMT,SPY",
    ],
)
def test_seeded_data_endpoints(client: Any, path: str) -> None:
    response = client.get(path)
    assert response.status_code == 200
    assert response.json()


@pytest.mark.parametrize(
    ("path", "extra"),
    [
        ("/api/analysis/overview", {}),
        ("/api/analysis/priced-in-score", {}),
        ("/api/analysis/regimes", {}),
        ("/api/analysis/event-study", {"window": 5}),
        (
            "/api/analysis/derivatives",
            {"lookback": 63, "smoothing_window": 63, "metric": "smoothed_velocity"},
        ),
        ("/api/analysis/scenario", {"scenario": "base", "years": 3}),
    ],
)
def test_analysis_endpoints(
    client: Any, analysis_payload: dict[str, Any], path: str, extra: dict[str, Any]
) -> None:
    response = client.post(path, json={**analysis_payload, **extra})
    assert response.status_code == 200, response.text
    assert response.json()["metadata"]["run_id"]


def test_score_uses_active_benchmark(client: Any, analysis_payload: dict[str, Any]) -> None:
    spy = client.post("/api/analysis/priced-in-score", json=analysis_payload).json()
    ita = client.post(
        "/api/analysis/priced-in-score", json={**analysis_payload, "benchmark": "ITA"}
    ).json()
    spy_excess = {row["ticker"]: row["post_2022_excess_return"] for row in spy["rows"]}
    ita_excess = {row["ticker"]: row["post_2022_excess_return"] for row in ita["rows"]}
    assert spy_excess != ita_excess


def test_custom_report_scores_against_core_peer_universe(client: Any) -> None:
    response = client.post(
        "/api/reports/custom-ticker",
        json={
            "ticker": "LMT",
            "benchmark": "SPY",
            "start_date": "2017-01-01",
            "end_date": "2026-07-26",
            "event_window": 5,
        },
    )
    assert response.status_code == 200, response.text
    report = response.json()
    assert len(report["score_peer_universe"]) == 6
    assert report["score"] != 42.0
    assert "Not investment advice" in report["exports"]["markdown"]


def test_valuation_and_memo_exports(client: Any, analysis_payload: dict[str, Any]) -> None:
    valuation = client.post(
        "/api/analysis/valuation?ticker=LMT",
        json={**analysis_payload, "tickers": ["LMT"]},
    )
    assert valuation.status_code == 200
    assert valuation.json()["ticker"] == "LMT"
    memo = client.post(
        "/api/reports/memo",
        json={**analysis_payload, "scenario": "base", "manual_adjustment": 0, "years": 3},
    )
    assert memo.status_code == 200
    assert "Not investment advice" in memo.json()["markdown"]
    assert memo.json()["csv"]


def test_demo_refresh_never_attempts_network(client: Any) -> None:
    response = client.post("/api/refresh", json={"request_types": ["market"], "tickers": ["LMT"]})
    assert response.status_code == 200
    assert response.json()["status"] == "demo"
    assert response.json()["refreshed"] == []


def test_validation_errors_are_structured(client: Any, analysis_payload: dict[str, Any]) -> None:
    response = client.post(
        "/api/analysis/overview",
        json={**analysis_payload, "benchmark": "INVALID", "tickers": ["bad ticker"]},
        headers={"X-Request-ID": "test-request"},
    )
    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"
    assert response.json()["request_id"] == "test-request"


def test_market_data_default_end_date_is_request_safe(client: Any) -> None:
    response = client.get("/api/market-data?tickers=LMT&start_date=2024-01-01")
    assert response.status_code == 200
    assert response.json()["count"] > 0

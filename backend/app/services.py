from __future__ import annotations

import hashlib
import json
from datetime import UTC, date, datetime
from typing import Any

import numpy as np
import pandas as pd
from sqlalchemy.orm import Session

from .analytics.derivatives import derivative_diagnostics
from .analytics.events import event_study
from .analytics.prices import (
    drawdown_series,
    indexed_performance,
    prepare_price_matrix,
    regime_metrics,
    rolling_benchmark_diagnostics,
)
from .analytics.quality import assess_data_quality
from .analytics.scenario import scenario_analysis
from .analytics.scoring import aggregate_verdict, score_contractors
from .analytics.valuation import historical_valuation, valuation_summary
from .config import Settings
from .constants import (
    APP_VERSION,
    BASELINE_END,
    BASELINE_START,
    CORE_CONTRACTORS,
    COVID_END,
    COVID_START,
    DISCLAIMER,
    FORMULA_VERSION,
    STRUCTURAL_BREAK,
)
from .provider_service import ProviderService
from .providers.yahoo import YahooFinanceProvider
from .reports import custom_report_markdown, investment_memo_markdown, rows_to_csv
from .repository import Repository
from .schemas import (
    AnalysisRequest,
    CustomTickerRequest,
    DerivativeRequest,
    EventStudyRequest,
    MemoRequest,
    ScenarioRequest,
)


class AnalysisService:
    def __init__(self, session: Session, settings: Settings) -> None:
        self.settings = settings
        self.repository = Repository(session)
        self.provider_service = ProviderService(settings, self.repository, YahooFinanceProvider())

    def ensure_tickers(self, tickers: list[str], start: date, end: date) -> None:
        existing_profiles = {row["ticker"] for row in self.repository.profiles(tickers)}
        market = self.repository.market_data(tickers, start, end)
        existing_market = set(market["ticker"].unique()) if not market.empty else set()
        missing = sorted(set(tickers).difference(existing_profiles & existing_market))
        if missing and not self.settings.demo_mode:
            self.provider_service.refresh(["market", "profiles", "statements"], missing, start, end)

    def _prices(self, request: AnalysisRequest) -> tuple[pd.DataFrame, pd.DataFrame]:
        all_tickers = list(dict.fromkeys([*request.tickers, request.benchmark]))
        self.ensure_tickers(all_tickers, request.start_date, request.end_date)
        market = self.repository.market_data(all_tickers, request.start_date, request.end_date)
        return market, prepare_price_matrix(market, all_tickers)

    def regimes(self, request: AnalysisRequest, *, save: bool = True) -> dict[str, Any]:
        market, prices = self._prices(request)
        metrics = regime_metrics(prices, request.tickers, request.benchmark)
        chart_prices = prices.copy()
        if not request.include_covid and not chart_prices.empty:
            chart_prices = chart_prices.loc[
                ~(
                    (chart_prices.index >= pd.Timestamp(COVID_START))
                    & (chart_prices.index <= pd.Timestamp(COVID_END))
                )
            ]
        indexed = indexed_performance(chart_prices)
        if not isinstance(indexed, pd.DataFrame):
            raise TypeError("A price matrix must produce an indexed DataFrame")
        series = self._frame_records(indexed, max_points=1800)
        drawdowns: dict[str, list[dict[str, Any]]] = {}
        rolling: dict[str, list[dict[str, Any]]] = {}
        for ticker in request.tickers:
            if ticker not in prices:
                drawdowns[ticker] = []
                rolling[ticker] = []
                continue
            returns = prices[ticker].pct_change(fill_method=None)
            drawdowns[ticker] = self._series_records(drawdown_series(returns), "drawdown", 1800)
            rolling_frame = rolling_benchmark_diagnostics(prices, ticker, request.benchmark)
            rolling[ticker] = self._frame_records(rolling_frame, max_points=900)
        result = {
            "benchmark": request.benchmark,
            "baseline": {"start": BASELINE_START, "end": BASELINE_END},
            "post_2022_start": STRUCTURAL_BREAK,
            "covid_window": {
                "start": COVID_START,
                "end": COVID_END,
                "shown": request.include_covid,
            },
            "metrics": metrics,
            "indexed_series": series,
            "drawdowns": drawdowns,
            "rolling": rolling,
        }
        result["metadata"] = self._metadata("regimes", request.model_dump(), market, save=save)
        return json_safe(result)

    def event_analysis(self, request: EventStudyRequest, *, save: bool = True) -> dict[str, Any]:
        market, prices = self._prices(request)
        events = self.repository.events()
        if request.custom_event:
            custom = request.custom_event.model_dump(mode="json")
            custom["source_url"] = str(custom["source_url"]) if custom["source_url"] else None
            custom["is_custom"] = True
            events.append(custom)
            if request.save_custom_event:
                if not custom["source_url"]:
                    raise ValueError("A saved custom event requires an HTTPS source URL")
                self.repository.add_custom_event(custom)
        result = event_study(prices, request.tickers, request.benchmark, events, request.window)
        result["registry"] = events
        result["metadata"] = self._metadata("event-study", request.model_dump(), market, save=save)
        return json_safe(result)

    def derivatives(self, request: DerivativeRequest, *, save: bool = True) -> dict[str, Any]:
        market, prices = self._prices(request)
        rows: list[dict[str, Any]] = []
        for ticker in request.tickers:
            diagnostics = (
                derivative_diagnostics(prices[ticker], request.lookback, request.smoothing_window)
                if ticker in prices
                else {
                    "summary": {"interpretation": "Insufficient data", "observations": 0},
                    "series": [],
                }
            )
            rows.append({"ticker": ticker, **diagnostics})
        result = {
            "lookback": request.lookback,
            "smoothing_window": request.smoothing_window,
            "metric": request.metric,
            "rows": rows,
            "diagnostic_notice": "Discrete derivatives of log adjusted prices; not a standalone trading signal.",
            "metadata": self._metadata("derivatives", request.model_dump(), market, save=save),
        }
        return json_safe(result)

    def scores(self, request: AnalysisRequest, *, save: bool = True) -> dict[str, Any]:
        market, prices = self._prices(request)
        regimes = regime_metrics(prices, request.tickers, request.benchmark)
        events = event_study(
            prices, request.tickers, request.benchmark, self.repository.events(), 5
        )
        profiles = {row["ticker"]: row for row in self.repository.profiles(request.tickers)}
        fundamentals = self._latest_by_ticker(self.repository.fundamentals(request.tickers))
        statements = self.repository.statements(request.tickers)
        event_by_ticker = {row["ticker"]: row for row in events["tickers"]}
        regime_by_ticker = {row["ticker"]: row for row in regimes}
        score_inputs: list[dict[str, Any]] = []
        for ticker in request.tickers:
            profile = profiles.get(ticker, {})
            fundamental = fundamentals.get(ticker, {})
            regime = regime_by_ticker.get(ticker, {})
            derivative = (
                derivative_diagnostics(prices[ticker]) if ticker in prices else {"summary": {}}
            )["summary"]
            price_currency = self._ticker_currency(market, ticker)
            valuation_rows = (
                historical_valuation(
                    statements, prices[ticker], ticker, price_currency=price_currency
                )
                if ticker in prices
                else []
            )
            pe_history = valuation_summary(valuation_rows, "pe")
            ev_history = valuation_summary(valuation_rows, "ev_ebitda")
            manual_margin = fundamental.get("manual_operating_margin")
            manual_growth = fundamental.get("manual_revenue_growth")
            event_summary = event_by_ticker.get(ticker, {}).get("summary", {})
            score_inputs.append(
                {
                    "ticker": ticker,
                    "name": profile.get("name") or CORE_CONTRACTORS.get(ticker, ticker),
                    "post_2022_return": regime.get("post_2022", {}).get("annualized_return"),
                    "post_2022_excess_return": regime.get("post_2022_excess_return"),
                    "return_regime_shift": regime.get("return_regime_shift"),
                    "mean_absolute_terminal_car": event_summary.get("mean_absolute_terminal_car"),
                    "backlog_to_revenue": fundamental.get("backlog_to_revenue"),
                    "latest_velocity": derivative.get("latest_velocity"),
                    "acceleration_z_score": derivative.get("acceleration_z_score"),
                    "momentum_state": derivative.get("interpretation"),
                    "forward_pe": profile.get("forward_pe"),
                    "ev_ebitda": profile.get("ev_ebitda"),
                    "pe_premium_to_history": pe_history.get("premium_to_median"),
                    "ev_ebitda_premium_to_history": ev_history.get("premium_to_median"),
                    "effective_operating_margin": profile.get("operating_margin")
                    if profile.get("operating_margin") is not None
                    else manual_margin,
                    "effective_revenue_growth": profile.get("revenue_growth")
                    if profile.get("revenue_growth") is not None
                    else manual_growth,
                    "market_cap": profile.get("market_cap"),
                    "quote_type": profile.get("quote_type"),
                    "currency": fundamental.get("currency") or profile.get("currency"),
                    "valuation": {
                        "pe": pe_history,
                        "ev_ebitda": ev_history,
                        "history": valuation_rows,
                    },
                    "fundamental": fundamental or None,
                }
            )
        rows = score_contractors(score_inputs)
        usable = [row["score"] for row in rows]
        result = {
            "rows": rows,
            "median_score": float(np.median(usable)) if usable else None,
            "aggregate_verdict": aggregate_verdict(usable),
            "formula_version": FORMULA_VERSION,
            "formula": "clip(0.22 Return Heat + 0.14 Regime Shift + 0.20 Valuation + 0.14 Event + 0.12 Derivative - 0.10 Backlog - 0.08 Quality + 10, 0, 100)",
            "peer_universe": request.tickers,
            "benchmark": request.benchmark,
            "metadata": self._metadata("priced-in-score", request.model_dump(), market, save=save),
        }
        return json_safe(result)

    def overview(self, request: AnalysisRequest) -> dict[str, Any]:
        regimes = self.regimes(request, save=False)
        scores = self.scores(request, save=False)
        excess = [
            row["post_2022_excess_return"]
            for row in scores["rows"]
            if row.get("post_2022_excess_return") is not None
        ]
        median_excess = float(np.median(excess)) if excess else None
        narrative = self._narrative(scores, median_excess)
        market = self.repository.market_data(
            list(dict.fromkeys([*request.tickers, request.benchmark])),
            request.start_date,
            request.end_date,
        )
        return json_safe(
            {
                "aggregate_verdict": scores["aggregate_verdict"],
                "median_score": scores["median_score"],
                "median_post_2022_excess_return": median_excess,
                "narrative": narrative,
                "scores": scores["rows"],
                "regimes": regimes,
                "status": self._source_status(market),
                "metadata": self._metadata("overview", request.model_dump(), market),
            }
        )

    def scenario(self, request: ScenarioRequest, *, save: bool = True) -> dict[str, Any]:
        market, prices = self._prices(request)
        regimes = regime_metrics(prices, request.tickers, request.benchmark)
        annual_returns = {row["ticker"]: row["post_2022"]["annualized_return"] for row in regimes}
        annual_volatility = {
            row["ticker"]: row["post_2022"]["annualized_volatility"] for row in regimes
        }
        result = scenario_analysis(
            annual_returns,
            annual_volatility,
            selected_scenario=request.scenario,
            manual_adjustment=request.manual_adjustment,
            years=request.years,
            monte_carlo=request.monte_carlo,
            simulations=request.simulations,
            seed=request.seed,
        )
        result["metadata"] = self._metadata("scenario", request.model_dump(), market, save=save)
        return json_safe(result)

    def valuation(self, request: AnalysisRequest, ticker: str) -> dict[str, Any]:
        if ticker not in request.tickers:
            request = request.model_copy(update={"tickers": [ticker]})
        market, prices = self._prices(request)
        statements = self.repository.statements([ticker])
        rows = (
            historical_valuation(
                statements,
                prices[ticker],
                ticker,
                price_currency=self._ticker_currency(market, ticker),
            )
            if ticker in prices
            else []
        )
        return json_safe(
            {
                "ticker": ticker,
                "rows": rows,
                "summaries": {
                    metric: valuation_summary(rows, metric) for metric in ("pe", "ps", "ev_ebitda")
                },
                "notice": "Statement-derived proxies, not institutional point-in-time database values.",
                "metadata": self._metadata(
                    "valuation", {**request.model_dump(), "ticker": ticker}, market
                ),
            }
        )

    def custom_report(self, request: CustomTickerRequest) -> dict[str, Any]:
        self.ensure_tickers(
            [request.ticker, request.benchmark], request.start_date, request.end_date
        )
        analysis_request = AnalysisRequest(
            tickers=[request.ticker],
            benchmark=request.benchmark,
            start_date=request.start_date,
            end_date=request.end_date,
        )
        market = self.repository.market_data(
            [request.ticker, request.benchmark], request.start_date, request.end_date
        )
        profiles = self.repository.profiles([request.ticker])
        profile = profiles[0] if profiles else None
        price_rows = (
            [
                {str(key): value for key, value in row.items()}
                for row in market[market["ticker"] == request.ticker].to_dict(orient="records")
            ]
            if not market.empty
            else []
        )
        statement_frame = self.repository.statements([request.ticker])
        statement_years = (
            statement_frame["fiscal_year"].dropna().astype(int).tolist()
            if not statement_frame.empty
            else []
        )
        fundamental = self._latest_by_ticker(self.repository.fundamentals([request.ticker])).get(
            request.ticker
        )
        quality = assess_data_quality(
            request.ticker,
            price_rows,
            profile,
            statement_years,
            fundamental,
            demo_mode=self.settings.demo_mode,
        )
        quote_type = str((profile or {}).get("quote_type") or "unknown").lower()
        has_minimum = (
            len(price_rows) >= 504
            and profile is not None
            and request.benchmark in set(market.get("ticker", []))
        )
        report: dict[str, Any] = {
            "ticker": request.ticker,
            "benchmark": request.benchmark,
            "quote_type": quote_type,
            "coverage": quality["coverage"],
            "coverage_grade": quality["grade"],
            "recommendation": "Insufficient Data",
            "score": None,
            "post_2022_return": None,
            "post_2022_excess_return": None,
            "event_sensitivity": None,
            "backlog_to_revenue": fundamental.get("backlog_to_revenue") if fundamental else None,
            "momentum_state": "Insufficient data",
            "positives": [],
            "risks": [],
            "caveats": [],
            "sources": [fundamental["source_url"]] if fundamental else [],
            "data_quality": quality,
        }
        if has_minimum:
            peer_request = analysis_request.model_copy(
                update={
                    "tickers": list(dict.fromkeys([*CORE_CONTRACTORS, request.ticker])),
                }
            )
            score_result = self.scores(peer_request, save=False)
            score_row = next(
                (row for row in score_result["rows"] if row["ticker"] == request.ticker),
                None,
            )
            report["score_peer_universe"] = score_result["peer_universe"]
            event_request = EventStudyRequest(
                **analysis_request.model_dump(), window=request.event_window
            )
            event_result = self.event_analysis(event_request, save=False)
            event_summary = event_result["tickers"][0]["summary"] if event_result["tickers"] else {}
            if score_row:
                report.update(
                    {
                        "score": score_row["score"],
                        "post_2022_return": score_row.get("post_2022_return"),
                        "post_2022_excess_return": score_row.get("post_2022_excess_return"),
                        "event_sensitivity": event_summary.get("mean_absolute_terminal_car"),
                        "momentum_state": score_row.get("momentum_state"),
                        "valuation": score_row.get("valuation"),
                        "score_components": score_row.get("components"),
                        "missing_components": score_row.get("missing_components"),
                    }
                )
                minimum_score_coverage = score_row["coverage"] >= 0.55
                is_equity = quote_type in {"equity", "stock"}
                if minimum_score_coverage and is_equity:
                    report["recommendation"] = (
                        "Buy"
                        if score_row["score"] < 42
                        else ("Hold" if score_row["score"] < 68 else "Sell / Avoid")
                    )
                elif not is_equity:
                    report["caveats"].append(
                        "ETF/fund profile detected; contractor recommendation bands are not applied."
                    )
                if (score_row.get("post_2022_excess_return") or 0) > 0:
                    report["positives"].append(
                        "Post-2022 annualized return exceeds the selected benchmark."
                    )
                else:
                    report["risks"].append(
                        "Post-2022 annualized return does not exceed the selected benchmark."
                    )
                if (score_row.get("backlog_to_revenue") or 0) > 1.5:
                    report["positives"].append(
                        "Disclosed backlog provides more than 1.5x annual revenue coverage."
                    )
                if score_row["score"] >= 68:
                    report["risks"].append(
                        "Cross-sectional heat indicates a substantial premium may already be capitalized."
                    )
        if not has_minimum:
            report["caveats"].append(
                "Minimum requirements of 504 price rows, a profile, and benchmark overlap were not met."
            )
        if not report["positives"]:
            report["positives"].append(
                "No positive factor met the deterministic evidence threshold."
            )
        if not report["risks"]:
            report["risks"].append("Free-provider and statement-proxy limitations remain material.")
        report["caveats"].extend(
            [
                "Derivative diagnostics are not standalone trading signals.",
                "Research output only. Not investment advice.",
            ]
        )
        report["metadata"] = self._metadata("custom-ticker", request.model_dump(), market)
        report = json_safe(report)
        report["exports"] = {
            "markdown": custom_report_markdown(report),
            "json": json.dumps(report, indent=2, sort_keys=True, default=str),
            "csv": rows_to_csv([self._flatten_report(report)]),
        }
        return report

    def memo(self, request: MemoRequest) -> dict[str, Any]:
        base = AnalysisRequest(
            **request.model_dump(exclude={"scenario", "manual_adjustment", "years"})
        )
        score = self.scores(base, save=False)
        scenario_request = ScenarioRequest(
            **base.model_dump(),
            scenario=request.scenario,
            manual_adjustment=request.manual_adjustment,
            years=request.years,
        )
        scenario = self.scenario(scenario_request, save=False)
        excess = [
            row.get("post_2022_excess_return")
            for row in score["rows"]
            if row.get("post_2022_excess_return") is not None
        ]
        payload = {
            "generated_at": datetime.now(UTC).isoformat(),
            "filters": base.model_dump(mode="json"),
            "score": score,
            "scenario": scenario,
            "narrative": self._narrative(score, float(np.median(excess)) if excess else None),
            "disclaimer": DISCLAIMER,
        }
        payload["markdown"] = investment_memo_markdown(payload)
        payload["json"] = json.dumps(json_safe(payload), indent=2, sort_keys=True, default=str)
        payload["csv"] = rows_to_csv(score["rows"])
        return json_safe(payload)

    def data_quality(self, tickers: list[str]) -> dict[str, Any]:
        market = self.repository.market_data(tickers, date(2000, 1, 1), datetime.now(UTC).date())
        profiles = {row["ticker"]: row for row in self.repository.profiles(tickers)}
        statements = self.repository.statements(tickers)
        fundamentals = self._latest_by_ticker(self.repository.fundamentals(tickers))
        rows = []
        for ticker in tickers:
            price_rows = (
                [
                    {str(key): value for key, value in row.items()}
                    for row in market[market["ticker"] == ticker].to_dict(orient="records")
                ]
                if not market.empty
                else []
            )
            years = (
                statements.loc[statements["ticker"] == ticker, "fiscal_year"]
                .dropna()
                .astype(int)
                .tolist()
                if not statements.empty
                else []
            )
            rows.append(
                assess_data_quality(
                    ticker,
                    price_rows,
                    profiles.get(ticker),
                    years,
                    fundamentals.get(ticker),
                    demo_mode=self.settings.demo_mode,
                )
            )
        return json_safe(
            {
                "rows": rows,
                "calculation_runs": self.repository.calculation_runs(),
                "status": self._source_status(market),
                "methodology": {
                    "equity_profile_fields": "Market cap, valuation, margins, growth, and beta.",
                    "etf_profile_fields": "Assets, NAV, yield, category, family, and three-year beta; backlog is not required.",
                    "missing_sessions": "Estimated from elapsed calendar days and 252 sessions/year; exchange holidays are not modeled.",
                },
            }
        )

    def refresh(self, request_types: list[str], tickers: list[str]) -> dict[str, Any]:
        if self.settings.demo_mode:
            return {
                "status": "demo",
                "refreshed": [],
                "warning": "Offline demo mode is locked to audited seed data; no network request was made.",
            }
        statuses = self.provider_service.refresh(
            request_types, tickers, date(2017, 1, 1), datetime.now(UTC).date()
        )
        return json_safe({"status": "complete", "refreshed": statuses})

    def _metadata(
        self,
        analysis_type: str,
        parameters: dict[str, Any],
        market: pd.DataFrame,
        *,
        save: bool = True,
    ) -> dict[str, Any]:
        sources = [self._source_status(market)]
        deterministic = json.dumps(
            {
                "analysis": analysis_type,
                "parameters": parameters,
                "sources": sources,
                "code": APP_VERSION,
            },
            sort_keys=True,
            default=str,
        )
        run_id = hashlib.sha256(deterministic.encode()).hexdigest()[:20]
        generated_at = datetime.now(UTC)
        metadata = {
            "run_id": run_id,
            "generated_at": generated_at,
            "code_version": APP_VERSION,
            "formula_version": FORMULA_VERSION,
            "parameters": parameters,
            "sources": sources,
        }
        if save:
            self.repository.save_run(
                run_id, analysis_type, parameters, sources, APP_VERSION, generated_at
            )
        return metadata

    def _source_status(self, market: pd.DataFrame) -> dict[str, Any]:
        fetched_at = None
        if not market.empty and "fetched_at" in market:
            fetched_values = pd.to_datetime(
                market["fetched_at"], utc=True, errors="coerce"
            ).dropna()
            if not fetched_values.empty:
                fetched_at = fetched_values.max().to_pydatetime()
        mode = "demo" if self.settings.demo_mode else "cached"
        warning = (
            "Audited seed snapshot; use online mode and refresh for newer free-provider data."
            if self.settings.demo_mode
            else None
        )
        return {
            "mode": mode,
            "source": "Yahoo Finance seed snapshot"
            if self.settings.demo_mode
            else "Yahoo Finance / yfinance",
            "fetched_at": fetched_at,
            "cache_age_seconds": (
                max(0.0, (datetime.now(UTC) - fetched_at).total_seconds()) if fetched_at else None
            ),
            "warning": warning,
        }

    @staticmethod
    def _latest_by_ticker(rows: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
        result: dict[str, dict[str, Any]] = {}
        for row in sorted(rows, key=lambda value: value.get("fiscal_year", 0)):
            result[row["ticker"]] = row
        return result

    @staticmethod
    def _ticker_currency(market: pd.DataFrame, ticker: str) -> str | None:
        if market.empty or "currency" not in market:
            return None
        values = market.loc[market["ticker"] == ticker, "currency"].dropna()
        return str(values.iloc[-1]) if not values.empty else None

    @staticmethod
    def _frame_records(frame: pd.DataFrame, max_points: int) -> list[dict[str, Any]]:
        if frame.empty:
            return []
        step = max(1, int(np.ceil(len(frame) / max_points)))
        sampled = frame.iloc[::step]
        return [
            {
                "date": pd.Timestamp(str(index)).date().isoformat(),
                **{
                    str(column): float(value) if pd.notna(value) else None
                    for column, value in row.items()
                },
            }
            for index, row in sampled.iterrows()
        ]

    @staticmethod
    def _series_records(series: pd.Series, name: str, max_points: int) -> list[dict[str, Any]]:
        if series.empty:
            return []
        step = max(1, int(np.ceil(len(series) / max_points)))
        return [
            {
                "date": pd.Timestamp(str(index)).date().isoformat(),
                name: float(value) if pd.notna(value) else None,
            }
            for index, value in series.iloc[::step].items()
        ]

    @staticmethod
    def _narrative(scores: dict[str, Any], median_excess: float | None) -> str:
        median_score = scores.get("median_score")
        if median_score is None:
            return (
                "Coverage is insufficient to determine whether the conflict premium is capitalized."
            )
        valuation_clause = (
            "Cross-sectional pricing heat is elevated"
            if median_score >= 68
            else (
                "Pricing heat is mixed" if median_score >= 42 else "Pricing heat remains moderate"
            )
        )
        return_clause = (
            "the median contractor continues to outperform the selected benchmark"
            if median_excess is not None and median_excess > 0
            else "the median contractor does not outperform the selected benchmark"
        )
        coverage = np.mean([row.get("coverage", 0) for row in scores.get("rows", [])])
        return (
            f"{valuation_clause}; {return_clause} on a post-2022 annualized basis. "
            f"Average score-component coverage is {coverage:.0%}, so missing inputs remain explicitly neutral."
        )

    @staticmethod
    def _flatten_report(report: dict[str, Any]) -> dict[str, Any]:
        return {
            "ticker": report.get("ticker"),
            "benchmark": report.get("benchmark"),
            "recommendation": report.get("recommendation"),
            "score": report.get("score"),
            "coverage": report.get("coverage"),
            "post_2022_return": report.get("post_2022_return"),
            "post_2022_excess_return": report.get("post_2022_excess_return"),
            "event_sensitivity": report.get("event_sensitivity"),
            "backlog_to_revenue": report.get("backlog_to_revenue"),
            "momentum_state": report.get("momentum_state"),
            "generated_at": report.get("metadata", {}).get("generated_at"),
        }


def json_safe(value: Any) -> Any:
    if isinstance(value, BaseException):
        return str(value)
    if isinstance(value, dict):
        return {str(key): json_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [json_safe(item) for item in value]
    if isinstance(value, (datetime, date, pd.Timestamp)):
        return value.isoformat()
    if isinstance(value, np.generic):
        value = value.item()
    if isinstance(value, float) and (np.isnan(value) or np.isinf(value)):
        return None
    return value

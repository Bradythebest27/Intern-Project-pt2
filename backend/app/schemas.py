from __future__ import annotations

import re
from datetime import UTC, date, datetime
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, field_validator, model_validator

from .constants import BENCHMARKS, CORE_CONTRACTORS

TICKER_PATTERN = re.compile(r"^[A-Z0-9^][A-Z0-9.\-=^]{0,14}$")


def normalize_ticker(value: str) -> str:
    ticker = value.strip().upper()
    if not TICKER_PATTERN.fullmatch(ticker):
        raise ValueError("Ticker must be a valid Yahoo-compatible symbol")
    return ticker


class APIModel(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class SourceStatus(APIModel):
    mode: Literal["fresh", "cached", "stale", "demo", "partial", "error"]
    source: str
    fetched_at: datetime | None = None
    cache_age_seconds: float | None = None
    warning: str | None = None


class CalculationMetadata(APIModel):
    run_id: str
    generated_at: datetime
    code_version: str
    formula_version: str | None = None
    parameters: dict[str, Any]
    sources: list[SourceStatus]


class AnalysisRequest(APIModel):
    tickers: list[str] = Field(
        default_factory=lambda: list(CORE_CONTRACTORS), min_length=1, max_length=25
    )
    benchmark: str = "SPY"
    start_date: date = date(2017, 1, 1)
    end_date: date = Field(default_factory=lambda: datetime.now(UTC).date())
    include_covid: bool = True

    @field_validator("tickers")
    @classmethod
    def validate_tickers(cls, values: list[str]) -> list[str]:
        normalized = list(dict.fromkeys(normalize_ticker(value) for value in values))
        if len(normalized) != len(values):
            raise ValueError("Duplicate tickers are not allowed")
        return normalized

    @field_validator("benchmark")
    @classmethod
    def validate_benchmark(cls, value: str) -> str:
        ticker = normalize_ticker(value)
        if ticker not in BENCHMARKS:
            raise ValueError(f"benchmark must be one of {', '.join(BENCHMARKS)}")
        return ticker

    @model_validator(mode="after")
    def validate_dates(self) -> AnalysisRequest:
        if self.start_date >= self.end_date:
            raise ValueError("start_date must be before end_date")
        if (self.end_date - self.start_date).days > 7305:
            raise ValueError("date range cannot exceed 20 years")
        if self.start_date < date(2000, 1, 1):
            raise ValueError("start_date cannot precede 2000-01-01")
        return self


class EventInput(APIModel):
    date: date
    event: str = Field(min_length=3, max_length=240)
    category: str = Field(default="Custom", min_length=2, max_length=100)
    source: str = Field(default="Local analyst input", max_length=120)
    source_url: HttpUrl | None = None
    notes: str = Field(default="Not persisted unless explicitly saved.", max_length=500)


class EventStudyRequest(AnalysisRequest):
    window: Literal[3, 5, 10, 20] = 5
    custom_event: EventInput | None = None
    save_custom_event: bool = False


class DerivativeRequest(AnalysisRequest):
    lookback: Annotated[int, Field(ge=21, le=126)] = 63
    smoothing_window: Annotated[int, Field(ge=5, le=126)] = 63
    metric: Literal[
        "smoothed_velocity",
        "smoothed_acceleration",
        "rolling_volatility",
        "rolling_velocity",
        "rolling_acceleration",
    ] = "smoothed_velocity"


class ScenarioRequest(AnalysisRequest):
    scenario: Literal["de-escalation", "base", "escalation"] = "base"
    manual_adjustment: Annotated[float, Field(ge=-0.10, le=0.10)] = 0.0
    years: Annotated[int, Field(ge=1, le=10)] = 3
    monte_carlo: bool = False
    simulations: Annotated[int, Field(ge=250, le=10_000)] = 2000
    seed: int = 42


class CustomTickerRequest(APIModel):
    ticker: str
    benchmark: str = "SPY"
    start_date: date = date(2017, 1, 1)
    end_date: date = Field(default_factory=lambda: datetime.now(UTC).date())
    event_window: Literal[3, 5, 10, 20] = 5

    @field_validator("ticker")
    @classmethod
    def validate_ticker(cls, value: str) -> str:
        return normalize_ticker(value)

    @field_validator("benchmark")
    @classmethod
    def validate_benchmark(cls, value: str) -> str:
        normalized = normalize_ticker(value)
        if normalized not in BENCHMARKS:
            raise ValueError(f"benchmark must be one of {', '.join(BENCHMARKS)}")
        return normalized

    @model_validator(mode="after")
    def validate_dates(self) -> CustomTickerRequest:
        if self.start_date >= self.end_date:
            raise ValueError("start_date must be before end_date")
        return self


class MemoRequest(AnalysisRequest):
    scenario: Literal["de-escalation", "base", "escalation"] = "base"
    manual_adjustment: Annotated[float, Field(ge=-0.10, le=0.10)] = 0.0
    years: Annotated[int, Field(ge=1, le=10)] = 3


class RefreshRequest(APIModel):
    request_types: list[Literal["market", "profiles", "statements"]] = ["market"]
    tickers: list[str] = Field(
        default_factory=lambda: [*CORE_CONTRACTORS, *BENCHMARKS], max_length=25
    )

    @field_validator("tickers")
    @classmethod
    def validate_tickers(cls, values: list[str]) -> list[str]:
        return list(dict.fromkeys(normalize_ticker(value) for value in values))


class StructuredError(APIModel):
    code: str
    message: str
    request_id: str
    details: list[dict[str, Any]] | None = None

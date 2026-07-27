from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime
from typing import Any, Protocol

import pandas as pd


@dataclass(frozen=True)
class ProviderResponse:
    data: pd.DataFrame | list[dict[str, Any]]
    source: str
    fetched_at: datetime
    cache_status: str = "fresh"
    stale_age_seconds: float | None = None
    warning: str | None = None


class MarketDataProvider(Protocol):
    name: str

    def fetch_market_data(
        self, tickers: list[str], start: date, end: date, interval: str = "1d"
    ) -> ProviderResponse: ...

    def fetch_profiles(self, tickers: list[str]) -> ProviderResponse: ...

    def fetch_statements(self, tickers: list[str]) -> ProviderResponse: ...

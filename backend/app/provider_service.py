from __future__ import annotations

from collections.abc import Callable
from datetime import date
from typing import Any

import pandas as pd

from .cache import CacheStore, DiskCache, RedisCache, canonical_cache_key
from .config import Settings
from .providers.base import MarketDataProvider, ProviderResponse
from .repository import Repository, normalize_datetime


class ProviderService:
    """Cache-first provider gateway with newest-stale fallback and scoped invalidation."""

    def __init__(
        self, settings: Settings, repository: Repository, provider: MarketDataProvider
    ) -> None:
        self.settings = settings
        self.repository = repository
        self.provider = provider
        disk_cache = DiskCache(settings.cache_dir)
        self.cache: CacheStore = (
            RedisCache(settings.redis_url, disk_cache) if settings.redis_url else disk_cache
        )

    def market_data(
        self,
        tickers: list[str],
        start: date,
        end: date,
        *,
        force: bool = False,
    ) -> ProviderResponse:
        key = canonical_cache_key(
            self.provider.name,
            "market",
            tickers=tickers,
            start=start.isoformat(),
            end=end.isoformat(),
            interval="1d",
        )
        return self._cached_call(
            key,
            self.settings.market_cache_ttl_seconds,
            lambda: self.provider.fetch_market_data(tickers, start, end),
            lambda payload: pd.DataFrame(payload),
            force=force,
        )

    def profiles(self, tickers: list[str], *, force: bool = False) -> ProviderResponse:
        key = canonical_cache_key(self.provider.name, "profiles", tickers=tickers)
        return self._cached_call(
            key,
            self.settings.market_cache_ttl_seconds,
            lambda: self.provider.fetch_profiles(tickers),
            lambda payload: list(payload),
            force=force,
        )

    def statements(self, tickers: list[str], *, force: bool = False) -> ProviderResponse:
        key = canonical_cache_key(self.provider.name, "statements", tickers=tickers)
        return self._cached_call(
            key,
            self.settings.statement_cache_ttl_seconds,
            lambda: self.provider.fetch_statements(tickers),
            lambda payload: list(payload),
            force=force,
        )

    def _cached_call(
        self,
        key: str,
        ttl_seconds: int,
        remote: Callable[[], ProviderResponse],
        hydrate: Callable[[Any], pd.DataFrame | list[dict[str, Any]]],
        *,
        force: bool,
    ) -> ProviderResponse:
        if not force:
            fresh = self.cache.read(key, ttl_seconds)
            if fresh:
                return ProviderResponse(
                    data=hydrate(fresh.payload),
                    source=self.provider.name,
                    fetched_at=fresh.fetched_at,
                    cache_status="cached",
                    stale_age_seconds=None,
                )
        try:
            response = remote()
            if isinstance(response.data, pd.DataFrame):
                payload = [
                    {str(key): None if pd.isna(value) else value for key, value in row.items()}
                    for row in response.data.to_dict(orient="records")
                ]
            else:
                payload = response.data
            self.cache.write(key, payload, fetched_at=response.fetched_at)
            return response
        except Exception as exc:
            stale = self.cache.read(key, ttl_seconds, allow_stale=True)
            if stale:
                return ProviderResponse(
                    data=hydrate(stale.payload),
                    source=self.provider.name,
                    fetched_at=stale.fetched_at,
                    cache_status="stale",
                    stale_age_seconds=stale.age_seconds,
                    warning=f"Upstream provider failed; newest stale cache used: {type(exc).__name__}",
                )
            raise RuntimeError(f"Provider request failed and no cache is available: {exc}") from exc

    def refresh(
        self,
        request_types: list[str],
        tickers: list[str],
        start: date,
        end: date,
    ) -> list[dict[str, Any]]:
        statuses: list[dict[str, Any]] = []
        for request_type in request_types:
            if request_type == "market":
                response = self.market_data(tickers, start, end, force=True)
                assert isinstance(response.data, pd.DataFrame)
                frame = response.data.copy()
                frame["date"] = pd.to_datetime(frame["date"]).dt.date
                frame["fetched_at"] = frame["fetched_at"].map(normalize_datetime)
                rows = self.repository.replace_market(frame, tickers)
            elif request_type == "profiles":
                response = self.profiles(tickers, force=True)
                assert isinstance(response.data, list)
                records = [
                    dict(row, fetched_at=normalize_datetime(row["fetched_at"]))
                    for row in response.data
                ]
                rows = self.repository.replace_profiles(records, tickers)
            elif request_type == "statements":
                response = self.statements(tickers, force=True)
                assert isinstance(response.data, list)
                records = [
                    dict(
                        row,
                        date=date.fromisoformat(str(row["date"])[:10]),
                        fetched_at=normalize_datetime(row["fetched_at"]),
                    )
                    for row in response.data
                ]
                rows = self.repository.replace_statements(records, tickers)
            else:
                continue
            statuses.append(
                {
                    "request_type": request_type,
                    "rows": rows,
                    "status": response.cache_status,
                    "source": response.source,
                    "fetched_at": response.fetched_at,
                    "warning": response.warning,
                }
            )
        return statuses

from __future__ import annotations

import hashlib
import json
import os
import tempfile
from contextlib import suppress
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Protocol

from .constants import SCHEMA_VERSION


def canonical_cache_key(
    provider: str,
    request_type: str,
    *,
    tickers: list[str] | tuple[str, ...] = (),
    start: str | None = None,
    end: str | None = None,
    interval: str | None = None,
    schema_version: str = SCHEMA_VERSION,
    extra: dict[str, Any] | None = None,
) -> str:
    """Return a deterministic SHA-256 key independent of ticker or dict ordering."""
    payload = {
        "provider": provider.lower(),
        "request_type": request_type.lower(),
        "schema_version": schema_version,
        "tickers": sorted({ticker.upper() for ticker in tickers}),
        "start": start,
        "end": end,
        "interval": interval,
        "extra": extra or {},
    }
    encoded = json.dumps(payload, sort_keys=True, separators=(",", ":"), default=str).encode()
    return hashlib.sha256(encoded).hexdigest()


@dataclass(frozen=True)
class CacheRead:
    payload: Any
    status: str
    fetched_at: datetime
    age_seconds: float
    key: str


class CacheStore(Protocol):
    def read(
        self, key: str, ttl_seconds: int, *, allow_stale: bool = False
    ) -> CacheRead | None: ...

    def write(self, key: str, payload: Any, *, fetched_at: datetime | None = None) -> Path: ...

    def invalidate(self, keys: list[str]) -> int: ...


class RedisClient(Protocol):
    def get(self, key: str) -> str | bytes | None: ...

    def set(self, key: str, value: str) -> object: ...

    def delete(self, *keys: str) -> int: ...


class DiskCache:
    """JSON disk cache with atomic writes and explicit stale reads."""

    def __init__(self, root: Path) -> None:
        self.root = root
        self.root.mkdir(parents=True, exist_ok=True)

    def _path(self, key: str) -> Path:
        if len(key) != 64 or any(character not in "0123456789abcdef" for character in key):
            raise ValueError("cache key must be a lowercase SHA-256 digest")
        return self.root / f"{key}.json"

    def read(self, key: str, ttl_seconds: int, *, allow_stale: bool = False) -> CacheRead | None:
        path = self._path(key)
        if not path.exists():
            return None
        try:
            envelope = json.loads(path.read_text(encoding="utf-8"))
            fetched_at = datetime.fromisoformat(envelope["fetched_at"])
            if fetched_at.tzinfo is None:
                fetched_at = fetched_at.replace(tzinfo=UTC)
            age = max(0.0, (datetime.now(UTC) - fetched_at).total_seconds())
            is_stale = age > ttl_seconds
            if is_stale and not allow_stale:
                return None
            return CacheRead(
                payload=envelope["payload"],
                status="stale" if is_stale else "cached",
                fetched_at=fetched_at,
                age_seconds=age,
                key=key,
            )
        except (OSError, ValueError, KeyError, TypeError, json.JSONDecodeError):
            quarantine = self.root.parent / "quarantine"
            quarantine.mkdir(parents=True, exist_ok=True)
            path.replace(quarantine / f"{path.stem}-{int(datetime.now().timestamp())}.invalid")
            return None

    def write(self, key: str, payload: Any, *, fetched_at: datetime | None = None) -> Path:
        path = self._path(key)
        envelope = {
            "schema_version": SCHEMA_VERSION,
            "fetched_at": (fetched_at or datetime.now(UTC)).isoformat(),
            "payload": payload,
        }
        handle, temporary_name = tempfile.mkstemp(
            prefix=f".{key}.", suffix=".tmp", dir=self.root, text=True
        )
        try:
            with os.fdopen(handle, "w", encoding="utf-8") as temporary_file:
                json.dump(envelope, temporary_file, allow_nan=False, separators=(",", ":"))
                temporary_file.flush()
                os.fsync(temporary_file.fileno())
            os.replace(temporary_name, path)
        finally:
            if os.path.exists(temporary_name):
                os.unlink(temporary_name)
        return path

    def invalidate(self, keys: list[str]) -> int:
        removed = 0
        for key in set(keys):
            path = self._path(key)
            if path.exists():
                path.unlink()
                removed += 1
        return removed


class RedisCache:
    """Shared Redis cache mirrored to disk for resilient offline fallback."""

    def __init__(
        self,
        url: str,
        fallback: DiskCache,
        *,
        client: RedisClient | None = None,
        prefix: str = "drpi:cache:",
    ) -> None:
        self.fallback = fallback
        if client is None:
            try:
                from redis import Redis  # type: ignore[import-not-found]
            except ImportError as exc:
                raise RuntimeError(
                    "Redis caching requires the backend 'redis' optional dependency"
                ) from exc
            client = Redis.from_url(
                url,
                decode_responses=True,
                socket_connect_timeout=1,
                socket_timeout=1,
                health_check_interval=30,
            )
        self.client: RedisClient = client
        self.prefix = prefix

    def _key(self, key: str) -> str:
        self.fallback._path(key)
        return f"{self.prefix}{key}"

    def read(self, key: str, ttl_seconds: int, *, allow_stale: bool = False) -> CacheRead | None:
        redis_key = self._key(key)
        try:
            encoded = self.client.get(redis_key)
        except Exception:
            return self.fallback.read(key, ttl_seconds, allow_stale=allow_stale)
        if encoded is None:
            return self.fallback.read(key, ttl_seconds, allow_stale=allow_stale)
        try:
            if isinstance(encoded, bytes):
                encoded = encoded.decode("utf-8")
            envelope = json.loads(encoded)
            fetched_at = datetime.fromisoformat(envelope["fetched_at"])
            if fetched_at.tzinfo is None:
                fetched_at = fetched_at.replace(tzinfo=UTC)
            age = max(0.0, (datetime.now(UTC) - fetched_at).total_seconds())
            is_stale = age > ttl_seconds
            if is_stale and not allow_stale:
                return None
            return CacheRead(
                payload=envelope["payload"],
                status="stale" if is_stale else "cached",
                fetched_at=fetched_at,
                age_seconds=age,
                key=key,
            )
        except (ValueError, KeyError, TypeError, json.JSONDecodeError):
            with suppress(Exception):
                self.client.delete(redis_key)
            return self.fallback.read(key, ttl_seconds, allow_stale=allow_stale)

    def write(self, key: str, payload: Any, *, fetched_at: datetime | None = None) -> Path:
        timestamp = fetched_at or datetime.now(UTC)
        path = self.fallback.write(key, payload, fetched_at=timestamp)
        envelope = {
            "schema_version": SCHEMA_VERSION,
            "fetched_at": timestamp.isoformat(),
            "payload": payload,
        }
        with suppress(Exception):
            self.client.set(
                self._key(key),
                json.dumps(envelope, allow_nan=False, separators=(",", ":")),
            )
        return path

    def invalidate(self, keys: list[str]) -> int:
        unique_keys = sorted(set(keys))
        removed = self.fallback.invalidate(unique_keys)
        if not unique_keys:
            return removed
        try:
            redis_removed = self.client.delete(*(self._key(key) for key in unique_keys))
        except Exception:
            redis_removed = 0
        return max(removed, int(redis_removed))

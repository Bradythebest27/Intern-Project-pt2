from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta

import pandas as pd
import pytest

from app.analytics.quality import assess_data_quality
from app.analytics.valuation import annualize_quarterly_statements, normalize_price_currency
from app.cache import DiskCache, RedisCache, canonical_cache_key
from app.config import Settings
from app.reports import rows_to_csv


def test_london_price_normalization_preserves_quote_metadata() -> None:
    assert normalize_price_currency(1250, "BA.L", "GBp") == (
        12.5,
        "GBP",
        "London quote converted from pence to pounds",
    )
    assert normalize_price_currency(125, "BA.L", "GBP") == (125, "GBP", None)
    assert normalize_price_currency(125, "LMT", "USD") == (125, "USD", None)


def test_quarterly_annualization_sums_flows_and_uses_latest_stocks() -> None:
    quarters = pd.DataFrame(
        {
            "ticker": ["A"] * 4,
            "date": pd.date_range("2024-03-31", periods=4, freq="QE"),
            "revenue": [1, 2, 3, 4],
            "ebitda": [1, 1, 1, 1],
            "ebit": [0.5] * 4,
            "net_income": [0.25] * 4,
            "total_debt": [10, 9, 8, 7],
            "cash": [1, 2, 3, 4],
            "ordinary_shares": [100] * 4,
            "diluted_average_shares": [100, 102, 104, 106],
            "currency": ["USD"] * 4,
            "source": ["test"] * 4,
        }
    )
    row = annualize_quarterly_statements(quarters).iloc[0]
    assert row["revenue"] == 10
    assert row["total_debt"] == 7
    assert row["diluted_average_shares"] == 103


def test_cache_key_is_order_independent() -> None:
    first = canonical_cache_key("Yahoo", "market", tickers=["RTX", "LMT"], extra={"b": 2, "a": 1})
    second = canonical_cache_key("yahoo", "MARKET", tickers=["LMT", "RTX"], extra={"a": 1, "b": 2})
    assert first == second
    assert len(first) == 64


def test_disk_cache_distinguishes_fresh_and_stale(tmp_path: pytest.TempPathFactory) -> None:
    cache = DiskCache(tmp_path)  # type: ignore[arg-type]
    key = canonical_cache_key("test", "profiles")
    cache.write(key, {"ok": True}, fetched_at=datetime.now(UTC) - timedelta(hours=2))
    assert cache.read(key, 60) is None
    stale = cache.read(key, 60, allow_stale=True)
    assert stale is not None
    assert stale.status == "stale"


def test_malformed_cache_is_quarantined(tmp_path: pytest.TempPathFactory) -> None:
    cache = DiskCache(tmp_path)  # type: ignore[arg-type]
    key = canonical_cache_key("test", "market")
    (tmp_path / f"{key}.json").write_text("{bad", encoding="utf-8")  # type: ignore[operator]
    assert cache.read(key, 60) is None
    assert list((tmp_path.parent / "quarantine").glob("*.invalid"))  # type: ignore[union-attr]


def test_csv_export_escapes_spreadsheet_formulas() -> None:
    output = rows_to_csv([{"ticker": "LMT", "comment": '=HYPERLINK("bad")'}])
    assert "'=HYPERLINK" in output


def test_comma_separated_origins_parse_before_settings_decode(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DRPI_ALLOWED_ORIGINS", "https://one.example,https://two.example")
    settings = Settings(_env_file=None)  # type: ignore[call-arg]
    assert settings.allowed_origins == ["https://one.example", "https://two.example"]


def test_etf_quality_does_not_require_backlog() -> None:
    profile = {
        "quote_type": "ETF",
        "total_assets": 1,
        "nav_price": 2,
        "fund_yield": 0.01,
        "category": "Defense",
        "fund_family": "Test",
        "beta_3y": 1,
        "fetched_at": datetime.now(UTC).isoformat(),
    }
    quality = assess_data_quality("ITA", [], profile, [], None, demo_mode=True)
    assert quality["backlog_required"] is False
    assert quality["manual_fundamental_available"] is None


def test_cache_envelope_is_valid_json(tmp_path: pytest.TempPathFactory) -> None:
    cache = DiskCache(tmp_path)  # type: ignore[arg-type]
    key = canonical_cache_key("test", "statements")
    path = cache.write(key, [{"value": 1}])
    assert json.loads(path.read_text(encoding="utf-8"))["payload"] == [{"value": 1}]


class FakeRedis:
    def __init__(self) -> None:
        self.values: dict[str, str] = {}

    def get(self, key: str) -> str | None:
        return self.values.get(key)

    def set(self, key: str, value: str) -> bool:
        self.values[key] = value
        return True

    def delete(self, *keys: str) -> int:
        removed = 0
        for key in keys:
            removed += int(self.values.pop(key, None) is not None)
        return removed


class UnavailableRedis(FakeRedis):
    def get(self, key: str) -> str | None:
        raise ConnectionError(key)

    def set(self, key: str, value: str) -> bool:
        raise ConnectionError(key)

    def delete(self, *keys: str) -> int:
        raise ConnectionError(keys)


def test_redis_cache_shares_and_mirrors_payload(tmp_path: pytest.TempPathFactory) -> None:
    disk = DiskCache(tmp_path)  # type: ignore[arg-type]
    client = FakeRedis()
    cache = RedisCache("redis://unused", disk, client=client)  # type: ignore[arg-type]
    key = canonical_cache_key("test", "market")

    path = cache.write(key, {"ok": True})
    path.unlink()

    result = cache.read(key, 60)
    assert result is not None
    assert result.payload == {"ok": True}
    assert cache.invalidate([key, key]) == 1


def test_redis_outage_uses_disk_mirror(tmp_path: pytest.TempPathFactory) -> None:
    disk = DiskCache(tmp_path)  # type: ignore[arg-type]
    cache = RedisCache(
        "redis://unused",
        disk,
        client=UnavailableRedis(),  # type: ignore[arg-type]
    )
    key = canonical_cache_key("test", "statements")

    path = cache.write(key, {"offline": True})
    result = cache.read(key, 60)

    assert path.exists()
    assert result is not None
    assert result.payload == {"offline": True}

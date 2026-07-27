from __future__ import annotations

import os
from collections.abc import Generator
from pathlib import Path
from typing import Any

import pytest


@pytest.fixture(scope="session")
def analysis_payload() -> dict[str, Any]:
    return {
        "tickers": ["LMT", "RTX", "NOC", "GD", "BA.L", "RHM.DE"],
        "benchmark": "SPY",
        "start_date": "2017-01-01",
        "end_date": "2026-07-26",
        "include_covid": True,
    }


@pytest.fixture(scope="session")
def client(tmp_path_factory: pytest.TempPathFactory) -> Generator[Any, None, None]:
    database = Path(tmp_path_factory.mktemp("database")) / "test.db"
    os.environ["DRPI_DATABASE_URL"] = f"sqlite:///{database.as_posix()}"
    os.environ["DRPI_DEMO_MODE"] = "true"
    os.environ["DRPI_ENVIRONMENT"] = "test"

    from app.config import get_settings

    get_settings.cache_clear()
    from fastapi.testclient import TestClient

    from app.main import app

    with TestClient(app) as test_client:
        yield test_client

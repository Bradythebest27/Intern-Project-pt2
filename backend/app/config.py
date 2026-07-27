from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Annotated

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_prefix="DRPI_",
        case_sensitive=False,
        extra="ignore",
    )

    environment: str = "development"
    demo_mode: bool = True
    database_url: str = "sqlite:///./data/drpi.db"
    cache_dir: Path = PROJECT_ROOT / "data" / "cache"
    seed_dir: Path = PROJECT_ROOT / "backend" / "data" / "seed"
    market_cache_ttl_seconds: int = Field(default=86_400, ge=60, le=2_592_000)
    statement_cache_ttl_seconds: int = Field(default=604_800, ge=60, le=7_776_000)
    allowed_origins: Annotated[list[str], NoDecode] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]
    log_level: str = "INFO"
    redis_url: str | None = None
    refresh_token: str | None = None

    @field_validator("allowed_origins", mode="before")
    @classmethod
    def parse_origins(cls, value: object) -> object:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @field_validator("environment")
    @classmethod
    def validate_environment(cls, value: str) -> str:
        normalized = value.lower()
        if normalized not in {"development", "test", "production"}:
            raise ValueError("environment must be development, test, or production")
        return normalized

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()

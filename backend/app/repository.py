from __future__ import annotations

import json
from datetime import UTC, date, datetime
from typing import Any

import pandas as pd
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from .database import (
    CalculationRun,
    DefenseBudget,
    EventRecord,
    Fundamental,
    MarketPoint,
    Profile,
    Statement,
)


class Repository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def table_count(self, model: type[Any]) -> int:
        return int(self.session.scalar(select(func.count()).select_from(model)) or 0)

    def market_data(self, tickers: list[str], start: date, end: date) -> pd.DataFrame:
        query = (
            select(MarketPoint)
            .where(MarketPoint.ticker.in_(tickers), MarketPoint.date.between(start, end))
            .order_by(MarketPoint.date, MarketPoint.ticker)
        )
        rows = self.session.scalars(query).all()
        return pd.DataFrame(
            [
                {
                    "date": row.date,
                    "ticker": row.ticker,
                    "open": row.open,
                    "high": row.high,
                    "low": row.low,
                    "close": row.close,
                    "adjusted_close": row.adjusted_close,
                    "volume": row.volume,
                    "currency": row.currency,
                    "source": row.source,
                    "fetched_at": row.fetched_at,
                }
                for row in rows
            ]
        )

    def profiles(self, tickers: list[str] | None = None) -> list[dict[str, Any]]:
        query = select(Profile).order_by(Profile.ticker)
        if tickers:
            query = query.where(Profile.ticker.in_(tickers))
        return [self._row_dict(row) for row in self.session.scalars(query).all()]

    def statements(self, tickers: list[str] | None = None) -> pd.DataFrame:
        query = select(Statement).order_by(Statement.ticker, Statement.date)
        if tickers:
            query = query.where(Statement.ticker.in_(tickers))
        return pd.DataFrame([self._row_dict(row) for row in self.session.scalars(query).all()])

    def events(self) -> list[dict[str, Any]]:
        return [
            self._row_dict(row)
            for row in self.session.scalars(select(EventRecord).order_by(EventRecord.date)).all()
        ]

    def budgets(self) -> list[dict[str, Any]]:
        return [
            self._row_dict(row)
            for row in self.session.scalars(
                select(DefenseBudget).order_by(DefenseBudget.country, DefenseBudget.year)
            ).all()
        ]

    def fundamentals(self, tickers: list[str] | None = None) -> list[dict[str, Any]]:
        query = select(Fundamental).order_by(Fundamental.ticker, Fundamental.fiscal_year)
        if tickers:
            query = query.where(Fundamental.ticker.in_(tickers))
        rows = [self._row_dict(row) for row in self.session.scalars(query).all()]
        for row in rows:
            revenue = row.get("revenue")
            operating_income = row.get("operating_income")
            backlog = row.get("backlog")
            row["backlog_to_revenue"] = (
                backlog / revenue if backlog is not None and revenue else None
            )
            row["manual_operating_margin"] = (
                operating_income / revenue if operating_income is not None and revenue else None
            )
        return rows

    def add_custom_event(self, event: dict[str, Any]) -> None:
        self.session.add(EventRecord(**{**event, "is_custom": True}))
        self.session.commit()

    def save_run(
        self,
        run_id: str,
        analysis_type: str,
        parameters: dict[str, Any],
        sources: list[dict[str, Any]],
        code_version: str,
        generated_at: datetime,
    ) -> None:
        run = CalculationRun(
            id=run_id,
            analysis_type=analysis_type,
            parameters_json=json.dumps(parameters, sort_keys=True, default=str),
            source_snapshot_json=json.dumps(sources, sort_keys=True, default=str),
            code_version=code_version,
            generated_at=generated_at,
        )
        self.session.merge(run)
        self.session.commit()

    def calculation_runs(self, limit: int = 20) -> list[dict[str, Any]]:
        query = select(CalculationRun).order_by(CalculationRun.generated_at.desc()).limit(limit)
        return [self._row_dict(row) for row in self.session.scalars(query).all()]

    def replace_market(self, frame: pd.DataFrame, tickers: list[str]) -> int:
        self.session.execute(delete(MarketPoint).where(MarketPoint.ticker.in_(tickers)))
        records = [
            {str(key): None if pd.isna(value) else value for key, value in row.items()}
            for row in frame.to_dict(orient="records")
        ]
        self.session.bulk_insert_mappings(MarketPoint, records)
        self.session.commit()
        return len(records)

    def replace_profiles(self, records: list[dict[str, Any]], tickers: list[str]) -> int:
        self.session.execute(delete(Profile).where(Profile.ticker.in_(tickers)))
        self.session.bulk_insert_mappings(Profile, records)
        self.session.commit()
        return len(records)

    def replace_statements(self, records: list[dict[str, Any]], tickers: list[str]) -> int:
        self.session.execute(delete(Statement).where(Statement.ticker.in_(tickers)))
        self.session.bulk_insert_mappings(Statement, records)
        self.session.commit()
        return len(records)

    @staticmethod
    def _row_dict(row: Any) -> dict[str, Any]:
        return {
            column.name: getattr(row, column.name)
            for column in row.__table__.columns
            if column.name != "id"
        }


def normalize_datetime(value: str | datetime) -> datetime:
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=UTC)
    parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=UTC)

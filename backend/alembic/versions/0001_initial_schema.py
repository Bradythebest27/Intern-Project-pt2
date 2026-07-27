"""Create the DRPI persistence schema.

Revision ID: 0001_initial_schema
Revises: None
Create Date: 2026-07-27
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0001_initial_schema"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "market_data",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("ticker", sa.String(length=24), nullable=False),
        sa.Column("open", sa.Float()),
        sa.Column("high", sa.Float()),
        sa.Column("low", sa.Float()),
        sa.Column("close", sa.Float()),
        sa.Column("adjusted_close", sa.Float()),
        sa.Column("volume", sa.Float()),
        sa.Column("currency", sa.String(length=8)),
        sa.Column("source", sa.String(length=64), nullable=False),
        sa.Column("fetched_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ux_market_date_ticker", "market_data", ["date", "ticker"], unique=True)
    op.create_index("ix_market_ticker_date", "market_data", ["ticker", "date"])

    op.create_table(
        "profiles",
        sa.Column("ticker", sa.String(length=24), primary_key=True),
        sa.Column("name", sa.String(length=180), nullable=False),
        sa.Column("quote_type", sa.String(length=32), nullable=False),
        sa.Column("category", sa.String(length=120)),
        sa.Column("fund_family", sa.String(length=120)),
        sa.Column("market_cap", sa.Float()),
        sa.Column("total_assets", sa.Float()),
        sa.Column("nav_price", sa.Float()),
        sa.Column("fund_yield", sa.Float()),
        sa.Column("trailing_pe", sa.Float()),
        sa.Column("forward_pe", sa.Float()),
        sa.Column("ev_revenue", sa.Float()),
        sa.Column("ev_ebitda", sa.Float()),
        sa.Column("profit_margin", sa.Float()),
        sa.Column("operating_margin", sa.Float()),
        sa.Column("revenue_growth", sa.Float()),
        sa.Column("beta", sa.Float()),
        sa.Column("beta_3y", sa.Float()),
        sa.Column("currency", sa.String(length=8)),
        sa.Column("source", sa.String(length=64), nullable=False),
        sa.Column("fetched_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "statements",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("ticker", sa.String(length=24), nullable=False),
        sa.Column("period_type", sa.String(length=16), nullable=False),
        sa.Column("fiscal_year", sa.Integer(), nullable=False),
        sa.Column("fiscal_quarter", sa.Integer()),
        sa.Column("fiscal_period", sa.String(length=16)),
        sa.Column("revenue", sa.Float()),
        sa.Column("ebitda", sa.Float()),
        sa.Column("ebit", sa.Float()),
        sa.Column("net_income", sa.Float()),
        sa.Column("diluted_average_shares", sa.Float()),
        sa.Column("ordinary_shares", sa.Float()),
        sa.Column("total_debt", sa.Float()),
        sa.Column("cash", sa.Float()),
        sa.Column("currency", sa.String(length=8)),
        sa.Column("source", sa.String(length=64), nullable=False),
        sa.Column("fetched_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index(
        "ux_statement_period", "statements", ["ticker", "date", "period_type"], unique=True
    )

    op.create_table(
        "events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("event", sa.String(length=240), nullable=False),
        sa.Column("category", sa.String(length=100), nullable=False),
        sa.Column("source", sa.String(length=120), nullable=False),
        sa.Column("source_url", sa.Text(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=False),
        sa.Column("is_custom", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.create_index("ux_event_date_name", "events", ["date", "event"], unique=True)

    op.create_table(
        "defense_budgets",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("country", sa.String(length=80), nullable=False),
        sa.Column("region", sa.String(length=80), nullable=False),
        sa.Column("year", sa.Integer(), nullable=False),
        sa.Column("is_estimate", sa.Boolean(), nullable=False),
        sa.Column("defense_spending_pct_gdp", sa.Float(), nullable=False),
        sa.Column("source_url", sa.Text(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=False),
    )
    op.create_index(
        "ux_budget_country_year", "defense_budgets", ["country", "year"], unique=True
    )

    op.create_table(
        "fundamentals_backlog",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("ticker", sa.String(length=24), nullable=False),
        sa.Column("company", sa.String(length=180), nullable=False),
        sa.Column("fiscal_year", sa.Integer(), nullable=False),
        sa.Column("currency", sa.String(length=8), nullable=False),
        sa.Column("unit_scale", sa.String(length=24), nullable=False),
        sa.Column("revenue", sa.Float()),
        sa.Column("operating_income", sa.Float()),
        sa.Column("backlog", sa.Float()),
        sa.Column("defense_backlog", sa.Float()),
        sa.Column("book_to_bill", sa.Float()),
        sa.Column("manual_revenue_growth", sa.Float()),
        sa.Column("source_url", sa.Text(), nullable=False),
        sa.Column("source_note", sa.Text(), nullable=False),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index(
        "ux_fundamental_ticker_year",
        "fundamentals_backlog",
        ["ticker", "fiscal_year"],
        unique=True,
    )

    op.create_table(
        "calculation_runs",
        sa.Column("id", sa.String(length=40), primary_key=True),
        sa.Column("analysis_type", sa.String(length=64), nullable=False),
        sa.Column("parameters_json", sa.Text(), nullable=False),
        sa.Column("source_snapshot_json", sa.Text(), nullable=False),
        sa.Column("code_version", sa.String(length=40), nullable=False),
        sa.Column("generated_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "data_snapshots",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("provider", sa.String(length=64), nullable=False),
        sa.Column("request_type", sa.String(length=64), nullable=False),
        sa.Column("cache_key", sa.String(length=64), nullable=False),
        sa.Column("cache_status", sa.String(length=24), nullable=False),
        sa.Column("request_parameters_json", sa.Text(), nullable=False),
        sa.Column("schema_version", sa.String(length=16), nullable=False),
        sa.Column("fetched_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("stale_age_seconds", sa.Float()),
    )
    op.create_index("ix_snapshot_cache_key", "data_snapshots", ["cache_key"])


def downgrade() -> None:
    op.drop_index("ix_snapshot_cache_key", table_name="data_snapshots")
    op.drop_table("data_snapshots")
    op.drop_table("calculation_runs")
    op.drop_index("ux_fundamental_ticker_year", table_name="fundamentals_backlog")
    op.drop_table("fundamentals_backlog")
    op.drop_index("ux_budget_country_year", table_name="defense_budgets")
    op.drop_table("defense_budgets")
    op.drop_index("ux_event_date_name", table_name="events")
    op.drop_table("events")
    op.drop_index("ux_statement_period", table_name="statements")
    op.drop_table("statements")
    op.drop_table("profiles")
    op.drop_index("ix_market_ticker_date", table_name="market_data")
    op.drop_index("ux_market_date_ticker", table_name="market_data")
    op.drop_table("market_data")

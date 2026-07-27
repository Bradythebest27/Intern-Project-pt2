from __future__ import annotations

import argparse
import json
from datetime import UTC, date, datetime

from .config import get_settings
from .constants import BENCHMARKS, CORE_CONTRACTORS
from .database import SessionLocal, create_schema
from .provider_service import ProviderService
from .providers.yahoo import YahooFinanceProvider
from .repository import Repository
from .seed import seed_database


def main() -> None:
    parser = argparse.ArgumentParser(prog="drpi", description="DRPI data administration")
    subparsers = parser.add_subparsers(dest="command", required=True)
    init_parser = subparsers.add_parser(
        "init-db", help="Create schema and import audited seed data"
    )
    init_parser.add_argument("--force", action="store_true")
    refresh_parser = subparsers.add_parser(
        "refresh", help="Refresh Yahoo-normalized source snapshots"
    )
    refresh_parser.add_argument("--tickers", default=",".join([*CORE_CONTRACTORS, *BENCHMARKS]))
    refresh_parser.add_argument("--types", default="market,profiles,statements")
    args = parser.parse_args()

    create_schema()
    with SessionLocal() as session:
        if args.command == "init-db":
            print(json.dumps(seed_database(session, force=args.force), indent=2))
            return
        settings = get_settings()
        if settings.demo_mode:
            raise SystemExit("Refusing network refresh while DRPI_DEMO_MODE=true")
        repository = Repository(session)
        gateway = ProviderService(settings, repository, YahooFinanceProvider())
        statuses = gateway.refresh(
            [item.strip() for item in args.types.split(",") if item.strip()],
            [item.strip().upper() for item in args.tickers.split(",") if item.strip()],
            date(2017, 1, 1),
            datetime.now(UTC).date(),
        )
        print(json.dumps(statuses, indent=2, default=str))


if __name__ == "__main__":
    main()

from __future__ import annotations

import logging
import secrets
import time
import uuid
from contextlib import asynccontextmanager
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Annotated, Any

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from .config import Settings, get_settings
from .constants import APP_NAME, APP_VERSION, BENCHMARKS, CORE_CONTRACTORS, DISCLAIMER
from .database import SessionLocal, create_schema, get_db
from .schemas import (
    AnalysisRequest,
    CustomTickerRequest,
    DerivativeRequest,
    EventStudyRequest,
    MemoRequest,
    RefreshRequest,
    ScenarioRequest,
)
from .seed import seed_database
from .services import AnalysisService, json_safe

logger = logging.getLogger("drpi")


@asynccontextmanager
async def lifespan(app: FastAPI):  # type: ignore[no-untyped-def]
    settings = get_settings()
    logging.basicConfig(level=getattr(logging, settings.log_level.upper(), logging.INFO))
    create_schema()
    with SessionLocal() as session:
        counts = seed_database(session)
        if counts:
            logger.info("Initialized audited seed dataset: %s", counts)
    yield


app = FastAPI(
    title=APP_NAME,
    summary="Explainable defense-equity conflict-premium research API",
    description=f"{DISCLAIMER} Free-provider data is not guaranteed point-in-time or institutional quality.",
    version=APP_VERSION,
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)
settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Accept", "Content-Type", "X-Request-ID", "X-DRPI-Refresh-Token"],
)


@app.middleware("http")
async def request_context(request: Request, call_next):  # type: ignore[no-untyped-def]
    request_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex
    request.state.request_id = request_id
    started = time.perf_counter()
    response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; "
        "script-src 'self'; connect-src 'self' http://127.0.0.1:8000 http://localhost:8000; "
        "font-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
    )
    response.headers["Server-Timing"] = f"app;dur={(time.perf_counter() - started) * 1000:.1f}"
    return response


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        content={
            "code": "validation_error",
            "message": "Request parameters failed validation",
            "request_id": getattr(request.state, "request_id", "unknown"),
            "details": json_safe(exc.errors()),
        },
    )


@app.exception_handler(HTTPException)
async def http_error(request: Request, exc: HTTPException) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "code": "http_error",
            "message": str(exc.detail),
            "request_id": getattr(request.state, "request_id", "unknown"),
        },
        headers=exc.headers,
    )


@app.exception_handler(Exception)
async def unhandled_error(request: Request, exc: Exception) -> JSONResponse:
    request_id = getattr(request.state, "request_id", "unknown")
    logger.exception("Unhandled request error id=%s", request_id)
    message = "Internal server error" if settings.is_production else str(exc)
    return JSONResponse(
        status_code=500,
        content={"code": "internal_error", "message": message, "request_id": request_id},
    )


def service(
    session: Annotated[Session, Depends(get_db)],
    current_settings: Annotated[Settings, Depends(get_settings)],
) -> AnalysisService:
    return AnalysisService(session, current_settings)


def parse_tickers(value: str | None, default: list[str]) -> list[str]:
    if not value:
        return default
    tickers = list(dict.fromkeys(item.strip().upper() for item in value.split(",") if item.strip()))
    if not 1 <= len(tickers) <= 25:
        raise HTTPException(422, "Between 1 and 25 tickers are required")
    from .schemas import normalize_ticker

    return [normalize_ticker(ticker) for ticker in tickers]


@app.get("/api/health", tags=["system"])
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "name": APP_NAME,
        "version": APP_VERSION,
        "mode": "demo" if settings.demo_mode else "online",
        "generated_at": datetime.now(UTC),
        "disclaimer": DISCLAIMER,
    }


@app.get("/api/universe", tags=["data"])
def universe() -> dict[str, Any]:
    return {
        "contractors": [
            {"ticker": key, "name": value, "quote_type": "EQUITY"}
            for key, value in CORE_CONTRACTORS.items()
        ],
        "benchmarks": [
            {"ticker": key, "name": value, "quote_type": "ETF"} for key, value in BENCHMARKS.items()
        ],
        "defaults": {
            "benchmark": "SPY",
            "start_date": "2017-01-01",
            "event_window": 5,
            "smoothing_window": 63,
        },
    }


@app.get("/api/market-data", tags=["data"])
def market_data(
    analysis: Annotated[AnalysisService, Depends(service)],
    tickers: str | None = None,
    start_date: date = date(2017, 1, 1),
    end_date: Annotated[date | None, Query()] = None,
) -> dict[str, Any]:
    selected = parse_tickers(tickers, list(CORE_CONTRACTORS))
    effective_end = end_date or datetime.now(UTC).date()
    if start_date >= effective_end or (effective_end - start_date).days > 7305:
        raise HTTPException(422, "Invalid or unbounded date range")
    frame = analysis.repository.market_data(selected, start_date, effective_end)
    return {"rows": json_safe(frame.to_dict(orient="records")), "count": len(frame)}


@app.get("/api/profiles", tags=["data"])
def profiles(
    analysis: Annotated[AnalysisService, Depends(service)], tickers: str | None = None
) -> dict[str, Any]:
    selected = parse_tickers(tickers, [*CORE_CONTRACTORS, *BENCHMARKS])
    return {"rows": json_safe(analysis.repository.profiles(selected))}


@app.get("/api/statements", tags=["data"])
def statements(
    analysis: Annotated[AnalysisService, Depends(service)], tickers: str | None = None
) -> dict[str, Any]:
    selected = parse_tickers(tickers, list(CORE_CONTRACTORS))
    return {"rows": json_safe(analysis.repository.statements(selected).to_dict(orient="records"))}


@app.get("/api/events", tags=["data"])
def events(analysis: Annotated[AnalysisService, Depends(service)]) -> dict[str, Any]:
    return {"rows": json_safe(analysis.repository.events())}


@app.get("/api/defense-budgets", tags=["data"])
def defense_budgets(analysis: Annotated[AnalysisService, Depends(service)]) -> dict[str, Any]:
    return {"rows": json_safe(analysis.repository.budgets()), "unit": "% of GDP"}


@app.get("/api/fundamentals", tags=["data"])
def fundamentals(
    analysis: Annotated[AnalysisService, Depends(service)], tickers: str | None = None
) -> dict[str, Any]:
    selected = parse_tickers(tickers, list(CORE_CONTRACTORS))
    return {"rows": json_safe(analysis.repository.fundamentals(selected))}


@app.post("/api/analysis/overview", tags=["analysis"])
def overview(
    request: AnalysisRequest, analysis: Annotated[AnalysisService, Depends(service)]
) -> dict[str, Any]:
    return analysis.overview(request)


@app.post("/api/analysis/regimes", tags=["analysis"])
def regimes(
    request: AnalysisRequest, analysis: Annotated[AnalysisService, Depends(service)]
) -> dict[str, Any]:
    return analysis.regimes(request)


@app.post("/api/analysis/event-study", tags=["analysis"])
def event_study_endpoint(
    request: EventStudyRequest, analysis: Annotated[AnalysisService, Depends(service)]
) -> dict[str, Any]:
    return analysis.event_analysis(request)


@app.post("/api/analysis/derivatives", tags=["analysis"])
def derivatives(
    request: DerivativeRequest, analysis: Annotated[AnalysisService, Depends(service)]
) -> dict[str, Any]:
    return analysis.derivatives(request)


@app.post("/api/analysis/priced-in-score", tags=["analysis"])
def priced_in_score(
    request: AnalysisRequest, analysis: Annotated[AnalysisService, Depends(service)]
) -> dict[str, Any]:
    return analysis.scores(request)


@app.post("/api/analysis/scenario", tags=["analysis"])
def scenario(
    request: ScenarioRequest, analysis: Annotated[AnalysisService, Depends(service)]
) -> dict[str, Any]:
    return analysis.scenario(request)


@app.post("/api/analysis/valuation", tags=["analysis"])
def valuation(
    request: AnalysisRequest,
    analysis: Annotated[AnalysisService, Depends(service)],
    ticker: str = Query(default="LMT"),
) -> dict[str, Any]:
    from .schemas import normalize_ticker

    return analysis.valuation(request, normalize_ticker(ticker))


@app.post("/api/reports/custom-ticker", tags=["reports"])
def custom_ticker(
    request: CustomTickerRequest, analysis: Annotated[AnalysisService, Depends(service)]
) -> dict[str, Any]:
    return analysis.custom_report(request)


@app.post("/api/reports/memo", tags=["reports"])
def memo(
    request: MemoRequest, analysis: Annotated[AnalysisService, Depends(service)]
) -> dict[str, Any]:
    return analysis.memo(request)


@app.get("/api/data-quality", tags=["data"])
def data_quality(
    analysis: Annotated[AnalysisService, Depends(service)], tickers: str | None = None
) -> dict[str, Any]:
    selected = parse_tickers(tickers, [*CORE_CONTRACTORS, *BENCHMARKS])
    return analysis.data_quality(selected)


@app.post("/api/refresh", tags=["system"])
def refresh(
    request: RefreshRequest,
    analysis: Annotated[AnalysisService, Depends(service)],
    refresh_token: Annotated[str | None, Header(alias="X-DRPI-Refresh-Token")] = None,
) -> dict[str, Any]:
    supplied_token = refresh_token or ""
    configured_token = settings.refresh_token or ""
    if settings.is_production and (
        not configured_token or not secrets.compare_digest(supplied_token, configured_token)
    ):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Refresh authorization failed")
    return analysis.refresh([str(item) for item in request.request_types], request.tickers)


frontend_dist = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if frontend_dist.exists():
    app.mount("/", StaticFiles(directory=frontend_dist, html=True), name="frontend")

FROM node:25-alpine AS frontend-build
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app/backend \
    DRPI_ENVIRONMENT=production \
    DRPI_DEMO_MODE=true \
    DRPI_DATABASE_URL=sqlite:////app/data/drpi.db \
    DRPI_CACHE_DIR=/app/data/cache \
    DRPI_SEED_DIR=/app/backend/data/seed \
    DRPI_ALLOWED_ORIGINS=http://localhost:8000,http://127.0.0.1:8000

WORKDIR /app
RUN groupadd --system --gid 10001 drpi \
    && useradd --system --uid 10001 --gid drpi --home-dir /app drpi
COPY backend/ /app/backend/
COPY alembic.ini /app/alembic.ini
RUN pip install --no-cache-dir '/app/backend[postgres,redis]' \
    && mkdir -p /app/data/cache \
    && chown -R drpi:drpi /app/data
COPY --from=frontend-build /build/frontend/dist /app/frontend/dist

USER 10001:10001
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=3)"
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 1"]

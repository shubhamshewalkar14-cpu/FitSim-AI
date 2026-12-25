import logging
import time
from uuid import uuid4
from fastapi import Request
from pathlib import Path
from alembic.config import Config
from alembic.migration import MigrationContext
from alembic.script import ScriptDirectory
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.v1.router import router as api_v1_router
from app.core.config import get_settings
from app.db.seed import seed_database
from app.db.session import Base, SessionLocal, engine

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("fitsim")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if settings.app_env == 'production':
        if settings.allow_dev_fallback_auth:
            raise RuntimeError('ALLOW_DEV_FALLBACK_AUTH must be false in production.')
        backend_root = Path(__file__).resolve().parents[1]
        config = Config(str(backend_root / 'alembic.ini'))
        config.set_main_option('script_location', str(backend_root / 'alembic'))
        expected = ScriptDirectory.from_config(config).get_current_head()
        with engine.connect() as connection:
            current = MigrationContext.configure(connection).get_current_revision()
        if current != expected:
            raise RuntimeError('Database migrations are required. Run alembic upgrade head before starting production.')
        if not settings.supabase_url and not settings.supabase_jwt_secret:
            raise RuntimeError('SUPABASE_URL or SUPABASE_JWT_SECRET must be configured in production.')
        if '*' in settings.cors_origin_list:
            raise RuntimeError('Wildcard CORS origin (*) is not permitted in production.')
        if settings.database_url.startswith('sqlite'):
            logger.warning('SQLite DATABASE_URL detected in production; configure PostgreSQL for persistent storage.')
    else:
        Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    logger.info("FitSim AI API initialized")
    yield


settings = get_settings()
is_prod = settings.app_env == "production"

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    lifespan=lifespan,
    docs_url=None if is_prod else "/docs",
    redoc_url=None if is_prod else "/redoc",
    openapi_url=None if is_prod else "/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"] if is_prod else ["Authorization", "Content-Type", "X-Dev-User-Id"],
)

app.include_router(api_v1_router, prefix=settings.api_v1_prefix)

_PUBLIC_CACHEABLE_PATHS = ("/api/v1/exercises", "/api/v1/muscles", "/api/v1/health", "/api/v1/ready")


@app.middleware("http")
async def monitor_requests(request: Request, call_next):
    # Avoid logging request bodies, tokens, identifiers and free-text query strings.
    start = time.monotonic()
    request_id = uuid4().hex
    status = 500
    try:
        response = await call_next(request)
        status = response.status_code
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if not any(request.url.path.startswith(prefix) for prefix in _PUBLIC_CACHEABLE_PATHS):
            response.headers["Cache-Control"] = "no-store"
        return response
    finally:
        elapsed = round((time.monotonic() - start) * 1000)
        if status >= 500 or elapsed >= 1500:
            logger.warning("request=%s method=%s route=%s status=%d elapsed_ms=%d",
                           request_id, request.method, getattr(request.scope.get("route"), "path", "unknown"),
                           status, elapsed)

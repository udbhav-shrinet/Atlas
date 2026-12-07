from __future__ import annotations

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from defcon_api.config import settings
from defcon_api.logging import configure_logging, get_logger
from defcon_api.routes import health, indicators, neri, sources, timeseries

logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Application lifespan manager."""
    configure_logging(settings.log_level)
    logger.info("starting_defcon_atlas_api", environment=settings.environment)

    # Initialize databases
    from defcon_api.db import init_db

    await init_db()

    yield

    logger.info("shutting_down_defcon_atlas_api")


app = FastAPI(
    title="DEFCON ATLAS API",
    description="Nuclear Escalation Risk Intelligence Platform",
    version="0.0.1",
    lifespan=lifespan,
    docs_url="/docs" if settings.is_dev else None,
    redoc_url="/redoc" if settings.is_dev else None,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routes
app.include_router(health.router, prefix="/health", tags=["health"])
app.include_router(indicators.router, prefix="/api/v1/indicators", tags=["indicators"])
app.include_router(timeseries.router, prefix="/api/v1/timeseries", tags=["timeseries"])
app.include_router(neri.router, prefix="/api/v1/neri", tags=["neri"])
app.include_router(sources.router, prefix="/api/v1/sources", tags=["sources"])


@app.exception_handler(Exception)
async def global_exception_handler(request, exc: Exception) -> JSONResponse:
    logger.exception("unhandled_exception", path=request.url.path, error=str(exc))
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error", "error_id": "ERR-500"},
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "defcon_api.main:app",
        host=settings.api_host,
        port=settings.api_port,
        reload=settings.is_dev,
        log_level=settings.log_level.lower(),
    )
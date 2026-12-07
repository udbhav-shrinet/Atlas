from __future__ import annotations

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from defcon_api.config import settings
from defcon_api.models import Base

engine: AsyncEngine | None = None
async_session_maker: async_sessionmaker[AsyncSession] | None = None


async def init_db() -> None:
    """Initialize database engine and create tables."""
    global engine, async_session_maker

    db_url = settings.database_url
    if db_url.startswith("sqlite://"):
        db_url = db_url.replace("sqlite://", "sqlite+aiosqlite://")

    engine = create_async_engine(
        db_url,
        echo=settings.is_dev,
        future=True,
    )

    async_session_maker = async_sessionmaker(
        engine, class_=AsyncSession, expire_on_commit=False
    )

    # Create tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    # Load source registry into database
    await _load_source_registry()


async def _load_source_registry() -> None:
    """Load sources from registry.yaml into database."""
    from pathlib import Path

    import yaml

    from defcon_api.models import Source, SourceStatus, SourceTier

    registry_path = Path(__file__).parents[3] / "sources" / "registry.yaml"
    if not registry_path.exists():
        return

    with open(registry_path) as f:
        data = yaml.safe_load(f)

    if not data or "sources" not in data:
        return

    async with async_session_maker() as session:
        for src_data in data["sources"]:
            # Check if source already exists
            from sqlalchemy import select
            existing = await session.execute(select(Source).where(Source.id == src_data["id"]))
            if existing.scalar_one_or_none():
                continue

            source = Source(
                id=src_data["id"],
                name=src_data["name"],
                category=src_data["category"],
                tier=SourceTier(src_data["tier"]),
                access_method=src_data["access_method"],
                auth=src_data.get("auth"),
                rate_limit=src_data.get("rate_limit"),
                cost_usd_month=src_data.get("cost_usd_month", 0.0),
                license=src_data.get("license"),
                commercial_use=src_data.get("commercial_use", "unknown"),
                attribution_required=src_data.get("attribution_required", True),
                update_cadence=src_data.get("update_cadence"),
                reliability_score=src_data.get("reliability_score", 0.5),
                state_media_flag=src_data.get("state_media_flag", False),
                indicators_fed=src_data.get("indicators_fed", []),
                last_verified=src_data.get("last_verified"),
                status=SourceStatus(src_data.get("status", "UNVERIFIED")),
                config=src_data.get("config", {}),
            )
            session.add(source)
        await session.commit()


async def close_db() -> None:
    """Close database connections."""
    global engine
    if engine:
        await engine.dispose()
        engine = None


@asynccontextmanager
async def get_session() -> AsyncGenerator[AsyncSession, None]:
    """Get database session."""
    if not async_session_maker:
        await init_db()
    async with async_session_maker() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


def get_engine() -> AsyncEngine:
    """Get database engine."""
    if not engine:
        raise RuntimeError("Database not initialized. Call init_db() first.")
    return engine
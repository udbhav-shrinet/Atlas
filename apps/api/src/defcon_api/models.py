"""
DEFCON ATLAS — Database Models
SQLAlchemy 2.0 async models for PostgreSQL/SQLite + TimescaleDB + pgvector
"""
from __future__ import annotations

import uuid
from datetime import datetime
from enum import Enum as PyEnum
from typing import TYPE_CHECKING

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

if TYPE_CHECKING:
    pass


class Base(DeclarativeBase):
    """Base class for all models."""
    pass


class SourceTier(PyEnum):
    P0 = "P0"
    P1 = "P1"
    P2 = "P2"


class SourceStatus(PyEnum):
    ACTIVE = "ACTIVE"
    DEGRADED = "DEGRADED"
    STALE = "STALE"
    BLOCKED = "BLOCKED"
    UNVERIFIED = "UNVERIFIED"


class IndicatorDirection(PyEnum):
    POSITIVE = 1   # Higher value = higher risk
    NEGATIVE = -1  # Higher value = lower risk


class CredibilityLabel(PyEnum):
    UNVERIFIED = "UNVERIFIED"
    CORROBORATED = "CORROBORATED"
    VERIFIED = "VERIFIED"
    DISPROVEN = "DISPROVEN"


class Source(Base):
    """Source registry table — mirrors sources/registry.yaml"""
    __tablename__ = "sources"
    __table_args__ = (
        Index("ix_sources_tier_status", "tier", "status"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    tier: Mapped[SourceTier] = mapped_column(Enum(SourceTier), nullable=False, index=True)
    access_method: Mapped[str] = mapped_column(String(64), nullable=False)
    auth: Mapped[str | None] = mapped_column(String(64), nullable=True)
    rate_limit: Mapped[str | None] = mapped_column(String(255), nullable=True)
    cost_usd_month: Mapped[float] = mapped_column(Float, default=0.0)
    license: Mapped[str | None] = mapped_column(Text, nullable=True)
    commercial_use: Mapped[str] = mapped_column(String(16), nullable=False)  # "true"/"false"/"unknown"
    attribution_required: Mapped[bool] = mapped_column(Boolean, default=True)
    update_cadence: Mapped[str | None] = mapped_column(String(64), nullable=True)
    reliability_score: Mapped[float] = mapped_column(Float, default=0.5)
    state_media_flag: Mapped[bool] = mapped_column(Boolean, default=False)
    indicators_fed: Mapped[list[str]] = mapped_column(JSON, default=list)
    last_verified: Mapped[str | None] = mapped_column(String(10), nullable=True)  # YYYY-MM-DD
    status: Mapped[SourceStatus] = mapped_column(Enum(SourceStatus), default=SourceStatus.UNVERIFIED, index=True)
    config: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # Relationships
    raw_events: Mapped[list[RawEvent]] = relationship("RawEvent", back_populates="source", lazy="dynamic")
    source_health: Mapped[list[SourceHealth]] = relationship("SourceHealth", back_populates="source", lazy="dynamic")


class RawEvent(Base):
    """Raw zone — immutable payloads with content hash"""
    __tablename__ = "raw_events"
    __table_args__ = (
        Index("ix_raw_events_source_fetched", "source_id", "fetched_at"),
        Index("ix_raw_events_timestamp", "event_timestamp"),
    )

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    source_id: Mapped[str] = mapped_column(String(64), ForeignKey("sources.id"), nullable=False, index=True)
    url: Mapped[str | None] = mapped_column(Text, nullable=True)
    event_timestamp: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    raw_payload: Mapped[dict] = mapped_column(JSON, nullable=False)
    language: Mapped[str | None] = mapped_column(String(8), nullable=True)

    # Relationships
    source: Mapped[Source] = relationship("Source", back_populates="raw_events")
    normalized_events: Mapped[list[NormalizedEvent]] = relationship("NormalizedEvent", back_populates="raw_event", lazy="dynamic")


class NormalizedEvent(Base):
    """Normalized unified event schema"""
    __tablename__ = "normalized_events"
    __table_args__ = (
        Index("ix_norm_events_actors", "actors", postgresql_using="gin"),
        Index("ix_norm_events_location", "country_iso", "lat", "lon"),
        Index("ix_norm_events_indicator_tags", "indicator_tags", postgresql_using="gin"),
        Index("ix_norm_events_credibility", "credibility_score"),
        Index("ix_norm_events_source_timestamp", "source_id", "timestamp"),
        UniqueConstraint("source_id", "external_id", name="uq_norm_event_source_external"),
    )

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    raw_event_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("raw_events.id"), nullable=False)
    source_id: Mapped[str] = mapped_column(String(64), ForeignKey("sources.id"), nullable=False)
    external_id: Mapped[str | None] = mapped_column(String(255), nullable=True)  # Source-specific ID
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    language: Mapped[str | None] = mapped_column(String(8), nullable=True)
    text: Mapped[str | None] = mapped_column(Text, nullable=True)
    actors: Mapped[list[str]] = mapped_column(JSON, default=list)
    country_iso: Mapped[str | None] = mapped_column(String(3), nullable=True)
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lon: Mapped[float | None] = mapped_column(Float, nullable=True)
    event_code: Mapped[str | None] = mapped_column(String(16), nullable=True)  # CAMEO code
    tone: Mapped[float | None] = mapped_column(Float, nullable=True)  # -100 to +100
    indicator_tags: Mapped[list[str]] = mapped_column(JSON, default=list)
    credibility_score: Mapped[float] = mapped_column(Float, default=0.5)
    corroboration_count: Mapped[int] = mapped_column(Integer, default=0)
    credibility_label: Mapped[CredibilityLabel] = mapped_column(Enum(CredibilityLabel), default=CredibilityLabel.UNVERIFIED)
    embedding: Mapped[list[float] | None] = mapped_column(JSON, nullable=True)  # pgvector in Postgres, JSON in SQLite
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    raw_event: Mapped[RawEvent] = relationship("RawEvent", back_populates="normalized_events")
    source: Mapped[Source] = relationship("Source")


class IndicatorValue(Base):
    """Feature store — hourly/daily indicator values per country/dyad/region"""
    __tablename__ = "indicator_values"
    __table_args__ = (
        Index("ix_indicator_values_lookup", "indicator_id", "entity_type", "entity_id", "timestamp", unique=True),
        Index("ix_indicator_values_entity", "entity_type", "entity_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    indicator_id: Mapped[str] = mapped_column(String(64), nullable=False)
    entity_type: Mapped[str] = mapped_column(String(32), nullable=False)  # "country", "dyad", "region"
    entity_id: Mapped[str] = mapped_column(String(64), nullable=False)  # ISO code, dyad key, region key
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    value: Mapped[float] = mapped_column(Float, nullable=False)
    normalized_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    uncertainty: Mapped[float | None] = mapped_column(Float, nullable=True)
    sample_count: Mapped[int] = mapped_column(Integer, default=1)
    as_of: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)  # For Time Machine
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class NeriSnapshot(Base):
    """NERI computed values with breakdown — versioned for Time Machine"""
    __tablename__ = "neri_snapshots"
    __table_args__ = (
        Index("ix_neri_snapshots_version", "model_version"),
    )

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    as_of: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    neri_value: Mapped[float] = mapped_column(Float, nullable=False)
    uncertainty: Mapped[float] = mapped_column(Float, nullable=False)
    model_version: Mapped[str] = mapped_column(String(32), nullable=False)
    breakdown: Mapped[dict] = mapped_column(JSON, nullable=False)  # indicator -> contribution
    probability_bands: Mapped[dict] = mapped_column(JSON, nullable=False)  # horizon -> {low, median, high}
    top_drivers: Mapped[list[dict]] = mapped_column(JSON, default=list)
    hotspots: Mapped[list[dict]] = mapped_column(JSON, default=list)
    sources_used: Mapped[list[str]] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class SourceHealth(Base):
    """Source freshness and health monitoring"""
    __tablename__ = "source_health"
    __table_args__ = (
    )

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    source_id: Mapped[str] = mapped_column(String(64), ForeignKey("sources.id"), nullable=False, index=True)
    checked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)
    last_event_timestamp: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    freshness_hours: Mapped[float | None] = mapped_column(Float, nullable=True)
    within_sla: Mapped[bool] = mapped_column(Boolean, default=True)
    event_count_24h: Mapped[int] = mapped_column(Integer, default=0)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[SourceStatus] = mapped_column(Enum(SourceStatus), default=SourceStatus.ACTIVE)

    # Relationships
    source: Mapped[Source] = relationship("Source", back_populates="source_health")


class CalibrationRun(Base):
    """Model calibration history"""
    __tablename__ = "calibration_runs"
    __table_args__ = (
    )

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    run_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)
    model_version: Mapped[str] = mapped_column(String(32), nullable=False)
    horizon: Mapped[str] = mapped_column(String(8), nullable=False)  # "30d", "1y", "5y"
    target_tier: Mapped[str] = mapped_column(String(8), nullable=False)  # "T1", "T2", "T3"
    brier_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    log_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    reliability_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)  # For reliability plot
    n_predictions: Mapped[int] = mapped_column(Integer, default=0)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)


class AnalogueEpisode(Base):
    """Historical Crisis Feature Table — encoded episodes for analogue matching"""
    __tablename__ = "analogue_episodes"
    __table_args__ = (
    )

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    episode_type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)  # "escalated", "deescalated", "non_escalated"
    peak_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    dyad: Mapped[str | None] = mapped_column(String(64), nullable=True)  # e.g., "US-USSR"
    region: Mapped[str | None] = mapped_column(String(64), nullable=True)
    feature_vector: Mapped[dict] = mapped_column(JSON, nullable=False)  # Indicator values at multiple pre-peak points
    outcome: Mapped[str | None] = mapped_column(String(255), nullable=True)
    coding_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    coder_agreement: Mapped[float | None] = mapped_column(Float, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
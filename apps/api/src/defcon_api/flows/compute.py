"""
DEFCON ATLAS — Indicator Computation & NERI Calculation
Computes indicator values from normalized events and calculates NERI.
"""
from __future__ import annotations

from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import numpy as np
import yaml
from prefect import flow, task
from prefect.logging import get_logger
from sqlalchemy import and_, select

from defcon_api.db import get_session, init_db
from defcon_api.models import (
    IndicatorValue,
    NeriSnapshot,
    NormalizedEvent,
    Source,
)

# ============================================================================
# Indicator Definitions
# ============================================================================

INDICATOR_DEFINITIONS = {
    "nuclear_rhetoric": {
        "name": "Nuclear Rhetoric",
        "unit": "events/day",
        "description": "Nuclear threats, rhetoric escalation, declaratory policy shifts",
        "direction": 1,
        "sources": ["gdelt_events", "bbc_rss", "aljazeera_rss", "dw_rss", "iaea_rss"],
        "tags": ["nuclear_rhetoric"],
    },
    "doctrine_change": {
        "name": "Doctrine Change",
        "unit": "events/day",
        "description": "Official nuclear doctrine modifications, posture reviews",
        "direction": 1,
        "sources": ["iaea_rss"],
        "tags": ["doctrine_change"],
    },
    "alert_level": {
        "name": "Alert Level",
        "unit": "events/day",
        "description": "Nuclear alert status changes, force readiness increases",
        "direction": 1,
        "sources": ["gdelt_events"],
        "tags": ["alert_level"],
    },
    "missile_test": {
        "name": "Missile Test",
        "unit": "events/day",
        "description": "Ballistic/cruise missile tests by nuclear-armed states",
        "direction": 1,
        "sources": ["gdelt_events"],
        "tags": ["missile_test"],
    },
    "treaty_status": {
        "name": "Treaty Status",
        "unit": "events/day",
        "description": "Treaty withdrawals, violations, verification failures",
        "direction": -1,  # Inverted: more events = lower risk
        "sources": ["iaea_rss"],
        "tags": ["treaty_status"],
    },
    "mobilization": {
        "name": "Mobilization",
        "unit": "events/day",
        "description": "Military mobilization, reserve call-ups, force deployments",
        "direction": 1,
        "sources": ["gdelt_events"],
        "tags": ["mobilization"],
    },
    "direct_clash": {
        "name": "Direct Clash",
        "unit": "events/day",
        "description": "Direct kinetic engagement between nuclear-armed states",
        "direction": 1,
        "sources": ["gdelt_events"],
        "tags": ["direct_clash"],
    },
    "proxy_war": {
        "name": "Proxy War",
        "unit": "events/day",
        "description": "Proxy conflicts involving nuclear state partners",
        "direction": 1,
        "sources": ["gdelt_events"],
        "tags": ["proxy_war"],
    },
    "sanctions_intensity": {
        "name": "Sanctions Intensity",
        "unit": "events/day",
        "description": "Sanctions escalation, financial warfare, trade disruption",
        "direction": 1,
        "sources": ["fred", "gdelt_events"],
        "tags": ["sanctions_intensity"],
    },
    "cyber_ci": {
        "name": "Cyber Critical Infrastructure",
        "unit": "events/day",
        "description": "Cyber operations on critical/command infrastructure",
        "direction": 1,
        "sources": ["cisa_kev", "gdelt_events"],
        "tags": ["cyber_ci"],
    },
}


# ============================================================================
# Helper Functions
# ============================================================================

def load_neri_weights() -> dict[str, float]:
    """Load NERI weights from config file."""
    config_path = Path(__file__).parents[5] / "config" / "neri_weights.yaml"
    with open(config_path) as f:
        data = yaml.safe_load(f)
    return data.get("weights", {})


def rolling_minmax_normalize(values: list[float], window: int = 365) -> list[float]:
    """Rolling min-max normalization with outlier clipping."""
    if not values:
        return []

    arr = np.array(values, dtype=float)
    normalized = np.zeros_like(arr)

    for i in range(len(arr)):
        start = max(0, i - window + 1)
        window_vals = arr[start:i+1]
        v_min = np.min(window_vals)
        v_max = np.max(window_vals)

        if v_max > v_min:
            # Clip outliers using IQR
            q1 = np.percentile(window_vals, 25)
            q3 = np.percentile(window_vals, 75)
            iqr = q3 - q1
            lower = q1 - 3.0 * iqr
            upper = q3 + 3.0 * iqr
            clipped = np.clip(arr[i], lower, upper)
            normalized[i] = (clipped - v_min) / (v_max - v_min)
        else:
            normalized[i] = 0.5

    return normalized.tolist()


# ============================================================================
# Computation Tasks
# ============================================================================

@task
async def compute_daily_indicators(target_date: datetime | None = None) -> dict[str, dict]:
    """
    Compute indicator values for each country/dyad/region for a given date.
    Returns dict: indicator_id -> {entity_key -> value}
    """
    logger = get_logger()

    if target_date is None:
        target_date = datetime.now(UTC).replace(hour=0, minute=0, second=0, microsecond=0)

    start_of_day = target_date
    end_of_day = target_date + timedelta(days=1)
    as_of = datetime.now(UTC)

    logger.info(f"Computing indicators for {target_date.date()}")

    async with get_session() as session:
        # Get all normalized events for the day
        stmt = select(NormalizedEvent).where(
            and_(
                NormalizedEvent.timestamp >= start_of_day,
                NormalizedEvent.timestamp < end_of_day,
            )
        )
        result = await session.execute(stmt)
        events = result.scalars().all()

        # Aggregate by indicator and entity (country)
        indicator_data: dict[str, dict[str, list[float]]] = {}

        for event in events:
            for tag in event.indicator_tags:
                if tag not in INDICATOR_DEFINITIONS:
                    continue

                entity = event.country_iso or "GLOBAL"
                key = f"{tag}:{entity}"

                if tag not in indicator_data:
                    indicator_data[tag] = {}
                if entity not in indicator_data[tag]:
                    indicator_data[tag][entity] = []

                # Weight by credibility
                weight = event.credibility_score
                indicator_data[tag][entity].append(weight)

        # Compute daily values (sum of credibility-weighted events)
        daily_values = {}
        for indicator_id, entities in indicator_data.items():
            daily_values[indicator_id] = {}
            for entity, weights in entities.items():
                daily_values[indicator_id][entity] = sum(weights)

    logger.info(f"Computed {len(daily_values)} indicator series for {target_date.date()}")
    return daily_values


@task
async def store_indicator_values(daily_values: dict[str, dict], target_date: datetime, as_of: datetime) -> int:
    """Store computed indicator values in feature store."""
    logger = get_logger()
    stored = 0

    async with get_session() as session:
        for indicator_id, entities in daily_values.items():
            for entity_id, value in entities.items():
                # Check if exists
                stmt = select(IndicatorValue).where(
                    and_(
                        IndicatorValue.indicator_id == indicator_id,
                        IndicatorValue.entity_type == "country",
                        IndicatorValue.entity_id == entity_id,
                        IndicatorValue.timestamp == target_date,
                    )
                )
                existing = await session.execute(stmt)
                if existing.scalar_one_or_none():
                    continue

                iv = IndicatorValue(
                    indicator_id=indicator_id,
                    entity_type="country",
                    entity_id=entity_id,
                    timestamp=target_date,
                    value=value,
                    normalized_value=None,  # Will be computed in batch
                    uncertainty=None,
                    sample_count=1,
                    as_of=as_of,
                )
                session.add(iv)
                stored += 1

        await session.commit()

    logger.info(f"Stored {stored} indicator values")
    return stored


@task
async def normalize_indicator_values(lookback_days: int = 365) -> int:
    """Apply rolling min-max normalization to indicator values."""
    logger = get_logger()

    async with get_session() as session:
        # Get all indicator IDs
        stmt = select(IndicatorValue.indicator_id).distinct()
        result = await session.execute(stmt)
        indicator_ids = [row[0] for row in result.all()]

        total_updated = 0

        for indicator_id in indicator_ids:
            # Get all values for this indicator ordered by timestamp
            stmt = select(IndicatorValue).where(
                IndicatorValue.indicator_id == indicator_id
            ).order_by(IndicatorValue.timestamp)
            result = await session.execute(stmt)
            values = result.scalars().all()

            if not values:
                continue

            # Extract raw values and timestamps
            raw_values = [v.value for v in values]
            timestamps = [v.timestamp for v in values]

            # Apply rolling normalization
            normalized = rolling_minmax_normalize(raw_values, window=lookback_days)

            # Update in batch
            for i, val in enumerate(values):
                val.normalized_value = normalized[i]
                total_updated += 1

            # Commit in chunks
            if total_updated % 1000 == 0:
                await session.commit()

        await session.commit()

    logger.info(f"Normalized {total_updated} indicator values")
    return total_updated


@task
async def compute_neri(target_date: datetime | None = None) -> dict[str, Any]:
    """Compute NERI for a given date using weighted composite of normalized indicators."""
    logger = get_logger()

    if target_date is None:
        target_date = datetime.now(UTC).replace(hour=0, minute=0, second=0, microsecond=0)

    as_of = datetime.now(UTC)
    weights = load_neri_weights()

    logger.info(f"Computing NERI for {target_date.date()}")

    async with get_session() as session:
        # Get normalized indicator values for all entities on target_date
        # For global NERI, we aggregate across entities (weighted by event count)
        indicator_contributions = {}
        indicator_uncertainties = {}
        all_entity_values: dict[str, list[float]] = {}

        for indicator_id, weight in weights.items():
            if weight <= 0:
                continue

            stmt = select(IndicatorValue).where(
                and_(
                    IndicatorValue.indicator_id == indicator_id,
                    IndicatorValue.timestamp == target_date,
                    IndicatorValue.normalized_value.is_not(None),
                )
            )
            result = await session.execute(stmt)
            values = result.scalars().all()

            if not values:
                indicator_contributions[indicator_id] = 0.0
                indicator_uncertainties[indicator_id] = 0.0
                continue

            # Aggregate across entities (mean of normalized values)
            normalized_vals = [v.normalized_value for v in values]
            mean_val = np.mean(normalized_vals)
            std_val = np.std(normalized_vals) if len(normalized_vals) > 1 else 0.0

            # Apply direction
            direction = INDICATOR_DEFINITIONS.get(indicator_id, {}).get("direction", 1)
            adjusted_val = mean_val * direction

            # Contribution to NERI (0-100 scale)
            contribution = adjusted_val * weight * 100
            indicator_contributions[indicator_id] = contribution
            indicator_uncertainties[indicator_id] = std_val * weight * 100

            all_entity_values[indicator_id] = normalized_vals

        # Total NERI
        neri_value = sum(indicator_contributions.values())
        neri_value = max(0.0, min(100.0, neri_value))  # Clip to [0, 100]

        # Uncertainty: RSS of individual uncertainties
        total_uncertainty = np.sqrt(sum(u**2 for u in indicator_uncertainties.values()))
        total_uncertainty = max(0.0, min(50.0, total_uncertainty))  # Cap at 50

        # Top drivers
        sorted_contribs = sorted(
            indicator_contributions.items(),
            key=lambda x: abs(x[1]),
            reverse=True
        )
        top_drivers = [
            {
                "indicator": k,
                "contribution": v,
                "name": INDICATOR_DEFINITIONS.get(k, {}).get("name", k),
            }
            for k, v in sorted_contribs[:5]
        ]

        # Probability bands (baseline priors, not yet calibrated)
        prob_bands = {
            "30d": {"low": 0.001, "median": 0.005, "high": 0.02},
            "1y": {"low": 0.005, "median": 0.02, "high": 0.08},
            "5y": {"low": 0.01, "median": 0.05, "high": 0.15},
        }

        # Adjust bands based on NERI (simple heuristic)
        neri_factor = neri_value / 50.0  # 0-2 scale
        for horizon in prob_bands:
            for key in prob_bands[horizon]:
                prob_bands[horizon][key] = min(0.99, prob_bands[horizon][key] * max(0.5, neri_factor))

        # Hotspots (countries with highest indicator values)
        hotspots = []
        for indicator_id, entities in all_entity_values.items():
            # This is simplified - in production would query per-country
            pass

        # Sources used
        stmt = select(Source.id).where(Source.status == "ACTIVE")
        result = await session.execute(stmt)
        sources_used = [row[0] for row in result.all()]

        neri_snapshot = {
            "timestamp": target_date,
            "as_of": as_of,
            "neri_value": neri_value,
            "uncertainty": total_uncertainty,
            "model_version": "v0.1.0-baseline",
            "breakdown": indicator_contributions,
            "probability_bands": prob_bands,
            "top_drivers": top_drivers,
            "hotspots": hotspots,
            "sources_used": sources_used,
        }

    logger.info(f"NERI computed: {neri_value:.1f} ± {total_uncertainty:.1f}")
    return neri_snapshot


@task
async def store_neri_snapshot(neri_data: dict[str, Any]) -> None:
    """Store NERI snapshot in database."""
    logger = get_logger()

    async with get_session() as session:
        snapshot = NeriSnapshot(
            timestamp=neri_data["timestamp"],
            as_of=neri_data["as_of"],
            neri_value=neri_data["neri_value"],
            uncertainty=neri_data["uncertainty"],
            model_version=neri_data["model_version"],
            breakdown=neri_data["breakdown"],
            probability_bands=neri_data["probability_bands"],
            top_drivers=neri_data["top_drivers"],
            hotspots=neri_data["hotspots"],
            sources_used=neri_data["sources_used"],
        )
        session.add(snapshot)
        await session.commit()

    logger.info(f"Stored NERI snapshot for {neri_data['timestamp'].date()}")


# ============================================================================
# Main Computation Flow
# ============================================================================

@flow(name="compute-indicators-and-neri", description="Compute indicators and NERI for target date")
async def compute_flow(target_date: str | None = None) -> dict[str, Any]:
    """
    Main computation flow:
    1. Compute daily indicators from normalized events
    2. Store in feature store
    3. Normalize indicator values (rolling)
    4. Compute NERI
    5. Store NERI snapshot
    """
    logger = get_logger()

    if target_date:
        target_dt = datetime.strptime(target_date, "%Y-%m-%d").replace(tzinfo=UTC)
    else:
        target_dt = datetime.now(UTC).replace(hour=0, minute=0, second=0, microsecond=0)

    await init_db()

    # Step 1: Compute indicators
    daily_values = await compute_daily_indicators(target_dt)

    # Step 2: Store indicator values
    as_of = datetime.now(UTC)
    await store_indicator_values(daily_values, target_dt, as_of)

    # Step 3: Normalize (run periodically, not every day for efficiency)
    await normalize_indicator_values()

    # Step 4: Compute NERI
    neri_data = await compute_neri(target_dt)

    # Step 5: Store NERI
    await store_neri_snapshot(neri_data)

    return {
        "date": target_dt.date().isoformat(),
        "neri": neri_data["neri_value"],
        "uncertainty": neri_data["uncertainty"],
        "indicators_computed": len(daily_values),
    }


@flow(name="backfill-neri", description="Backfill NERI for date range")
async def backfill_neri_flow(start_date: str, end_date: str) -> dict:
    """Backfill NERI computation for a date range."""
    logger = get_logger()
    await init_db()

    start = datetime.strptime(start_date, "%Y-%m-%d").replace(tzinfo=UTC)
    end = datetime.strptime(end_date, "%Y-%m-%d").replace(tzinfo=UTC)

    results = []
    current = start
    while current <= end:
        try:
            result = await compute_flow(current.strftime("%Y-%m-%d"))
            results.append(result)
            logger.info(f"Backfilled {current.date()}: NERI={result['neri']:.1f}")
        except Exception as e:
            logger.error(f"Backfill {current.date()} failed: {e}")
            results.append({"date": current.date().isoformat(), "error": str(e)})
        current += timedelta(days=1)

    return {"completed": len([r for r in results if "error" not in r]), "failed": len([r for r in results if "error" in r])}


if __name__ == "__main__":
    import asyncio
    asyncio.run(compute_flow())
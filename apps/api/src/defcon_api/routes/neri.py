from __future__ import annotations

from fastapi import APIRouter, Query

router = APIRouter()


@router.get("", summary="Get current NERI value")
async def get_current_neri(
    country: str | None = Query(None, description="ISO country code (global if omitted)"),
    as_of: str | None = Query(None, description="As-of date for Time Machine (YYYY-MM-DD)"),
) -> dict:
    """Get current NERI (Nuclear Escalation Risk Index) value with breakdown."""
    # TODO: Compute from indicator engine
    return {
        "neri": 23.5,
        "uncertainty": 8.2,
        "model_version": "v0.1.0-baseline",
        "last_updated": "2024-01-15T12:00:00Z",
        "as_of": as_of,
        "country": country or "global",
        "breakdown": {
            "nuclear_rhetoric": {"value": 45, "weight": 0.15, "contribution": 6.75},
            "doctrine_change": {"value": 0, "weight": 0.10, "contribution": 0.0},
            "alert_level": {"value": 10, "weight": 0.15, "contribution": 1.5},
            "missile_test": {"value": 20, "weight": 0.10, "contribution": 2.0},
            "treaty_status": {"value": 30, "weight": 0.10, "contribution": 3.0},
            "mobilization": {"value": 5, "weight": 0.10, "contribution": 0.5},
            "direct_clash": {"value": 0, "weight": 0.15, "contribution": 0.0},
            "proxy_war": {"value": 40, "weight": 0.10, "contribution": 4.0},
            "sanctions_intensity": {"value": 35, "weight": 0.05, "contribution": 1.75},
            "cyber_ci": {"value": 15, "weight": 0.05, "contribution": 0.75},
        },
        "probability_bands": {
            "30d": {"low": 0.001, "median": 0.005, "high": 0.02},
            "1y": {"low": 0.005, "median": 0.02, "high": 0.08},
            "5y": {"low": 0.02, "median": 0.08, "high": 0.25},
        },
        "disclaimer": "This is an analytical estimate, not an official warning system. For official alerts, consult national civil-defense channels.",
    }


@router.get("/history", summary="Get NERI historical values")
async def get_neri_history(
    country: str | None = Query(None),
    start_date: str | None = Query(None),
    end_date: str | None = Query(None),
    as_of: str | None = Query(None),
) -> dict:
    """Get NERI historical time series."""
    # TODO: Query feature store
    return {
        "country": country or "global",
        "as_of": as_of,
        "data": [],
        "message": "NERI history - TODO: implement feature store query",
    }


@router.get("/as-of/{date}", summary="Get NERI as of a specific date (Time Machine)")
async def get_neri_as_of(date: str, country: str | None = Query(None)) -> dict:
    """Get NERI value as of a specific historical date (Time Machine)."""
    # TODO: Query as-of snapshot from feature store
    return {
        "neri": 23.5,
        "date": date,
        "country": country or "global",
        "message": "Time Machine snapshot - TODO: implement as-of query",
    }
from __future__ import annotations

from fastapi import APIRouter, Query

router = APIRouter()


@router.get("/{indicator_id}", summary="Get time series for an indicator")
async def get_indicator_timeseries(
    indicator_id: str,
    country: str = Query(..., description="ISO country code"),
    start_date: str | None = Query(None, description="ISO date (YYYY-MM-DD)"),
    end_date: str | None = Query(None, description="ISO date (YYYY-MM-DD)"),
    as_of: str | None = Query(None, description="As-of date for Time Machine (YYYY-MM-DD)"),
    interval: str = Query("daily", description="Aggregation interval"),
) -> dict:
    """Get time series data for an indicator for a specific country."""
    # TODO: Query feature store
    return {
        "indicator_id": indicator_id,
        "country": country,
        "interval": interval,
        "as_of": as_of,
        "data": [],
        "message": "Time series data - TODO: implement feature store query",
    }


@router.get("/neri/history", summary="Get NERI historical values")
async def get_neri_history(
    country: str | None = Query(None, description="ISO country code (optional, global if omitted)"),
    start_date: str | None = Query(None),
    end_date: str | None = Query(None),
    as_of: str | None = Query(None, description="As-of date for Time Machine"),
) -> dict:
    """Get NERI historical time series."""
    # TODO: Query feature store
    return {
        "country": country or "global",
        "as_of": as_of,
        "data": [],
        "message": "NERI history - TODO: implement feature store query",
    }
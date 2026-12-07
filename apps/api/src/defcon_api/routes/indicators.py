from __future__ import annotations

from fastapi import APIRouter

router = APIRouter()


@router.get("", summary="List all indicators")
async def list_indicators() -> dict:
    """List all available indicators with metadata."""
    # TODO: Return from indicator definitions
    return {
        "indicators": [
            {"id": "nuclear_rhetoric", "name": "Nuclear Rhetoric", "unit": "z-score", "direction": "higher=worse"},
            {"id": "doctrine_change", "name": "Doctrine Change", "unit": "binary", "direction": "higher=worse"},
            {"id": "alert_level", "name": "Alert Level", "unit": "level 1-5", "direction": "higher=worse"},
            {"id": "missile_test", "name": "Missile Test", "unit": "count", "direction": "higher=worse"},
            {"id": "treaty_status", "name": "Treaty Status", "unit": "index", "direction": "lower=worse"},
            {"id": "mobilization", "name": "Mobilization", "unit": "index", "direction": "higher=worse"},
            {"id": "direct_clash", "name": "Direct Clash", "unit": "binary", "direction": "higher=worse"},
            {"id": "proxy_war", "name": "Proxy War Intensity", "unit": "index", "direction": "higher=worse"},
            {"id": "sanctions_intensity", "name": "Sanctions Intensity", "unit": "index", "direction": "higher=worse"},
            {"id": "cyber_ci", "name": "Cyber Critical Infrastructure", "unit": "count", "direction": "higher=worse"},
        ]
    }


@router.get("/{indicator_id}", summary="Get indicator metadata")
async def get_indicator(indicator_id: str) -> dict:
    """Get detailed metadata for a specific indicator."""
    # TODO: Return from indicator definitions
    return {"id": indicator_id, "message": "Indicator metadata - TODO"}
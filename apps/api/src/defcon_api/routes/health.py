from __future__ import annotations

from fastapi import APIRouter

router = APIRouter(tags=["health"])


@router.get("", summary="Health check")
async def health_check() -> dict[str, str]:
    """Simple health check endpoint."""
    return {"status": "healthy", "service": "defcon-atlas-api"}


@router.get("/ready", summary="Readiness check")
async def readiness_check() -> dict[str, str]:
    """Readiness check - verifies database connectivity."""
    # TODO: Check database connection
    return {"status": "ready", "service": "defcon-atlas-api"}
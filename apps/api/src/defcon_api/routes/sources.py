from __future__ import annotations

from fastapi import APIRouter

router = APIRouter()


@router.get("", summary="List all sources with status")
async def list_sources() -> dict:
    """List all registered data sources with their status and freshness."""
    # TODO: Load from Source Registry
    return {
        "sources": [
            {
                "id": "gdelt_events",
                "name": "GDELT 2.0 Events",
                "category": "news_events",
                "tier": "P0",
                "status": "ACTIVE",
                "last_fetched": "2024-01-15T06:00:00Z",
                "freshness_hours": 6,
                "sla_hours": 24,
            },
            {
                "id": "bbc_rss",
                "name": "BBC World RSS",
                "category": "news_events",
                "tier": "P0",
                "status": "ACTIVE",
                "last_fetched": "2024-01-15T11:30:00Z",
                "freshness_hours": 1,
                "sla_hours": 6,
            },
            {
                "id": "aljazeera_rss",
                "name": "Al Jazeera English RSS",
                "category": "news_events",
                "tier": "P0",
                "status": "ACTIVE",
                "last_fetched": "2024-01-15T11:15:00Z",
                "freshness_hours": 1,
                "sla_hours": 6,
            },
            {
                "id": "dw_rss",
                "name": "Deutsche Welle RSS",
                "category": "news_events",
                "tier": "P0",
                "status": "ACTIVE",
                "last_fetched": "2024-01-15T11:00:00Z",
                "freshness_hours": 1,
                "sla_hours": 6,
            },
            {
                "id": "iaea_rss",
                "name": "IAEA News RSS",
                "category": "nuclear_arms_control",
                "tier": "P0",
                "status": "ACTIVE",
                "last_fetched": "2024-01-15T08:00:00Z",
                "freshness_hours": 4,
                "sla_hours": 24,
            },
            {
                "id": "cisa_kev",
                "name": "CISA Known Exploited Vulnerabilities",
                "category": "cyber",
                "tier": "P0",
                "status": "ACTIVE",
                "last_fetched": "2024-01-15T07:00:00Z",
                "freshness_hours": 5,
                "sla_hours": 24,
            },
            {
                "id": "fred",
                "name": "FRED Economic Data",
                "category": "economics_sanctions",
                "tier": "P0",
                "status": "ACTIVE",
                "last_fetched": "2024-01-15T06:30:00Z",
                "freshness_hours": 6,
                "sla_hours": 24,
            },
        ]
    }


@router.get("/{source_id}/freshness", summary="Get freshness details for a source")
async def get_source_freshness(source_id: str) -> dict:
    """Get detailed freshness information for a specific source."""
    # TODO: Query freshness monitoring
    return {
        "source_id": source_id,
        "status": "ACTIVE",
        "last_fetch": "2024-01-15T11:30:00Z",
        "next_scheduled": "2024-01-15T17:30:00Z",
        "sla_hours": 6,
        "current_freshness_hours": 1,
        "within_sla": True,
        "fetch_history": [
            {"timestamp": "2024-01-15T11:30:00Z", "status": "success", "records": 42},
            {"timestamp": "2024-01-15T05:30:00Z", "status": "success", "records": 38},
            {"timestamp": "2024-01-14T23:30:00Z", "status": "success", "records": 45},
        ],
    }
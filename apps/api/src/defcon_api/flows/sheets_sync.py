"""
DEFCON ATLAS — Google Sheets Sync (Free-tier Data Mirror)
Mirrors key data to Google Sheets for zero-cost persistence and sharing.
"""
from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta

from prefect import flow, task
from prefect.logging import get_logger
from sqlalchemy import select

from defcon_api.config import settings
from defcon_api.db import get_session, init_db
from defcon_api.models import IndicatorValue, NeriSnapshot, Source, SourceHealth

# ============================================================================
# Google Sheets Client
# ============================================================================

class SheetsClient:
    """Minimal Google Sheets API client using service account."""

    def __init__(self):
        self.credentials_path = settings.google_drive_credentials_path
        self.spreadsheet_id = settings.google_sheets_id
        self._service = None

    def _get_service(self):
        """Lazy-load Google Sheets service."""
        if self._service is not None:
            return self._service

        if not self.credentials_path or not self.spreadsheet_id:
            raise ValueError("Google Sheets credentials or spreadsheet ID not configured")

        from google.oauth2 import service_account
        from googleapiclient.discovery import build

        creds = service_account.Credentials.from_service_account_file(
            self.credentials_path,
            scopes=["https://www.googleapis.com/auth/spreadsheets"],
        )
        self._service = build("sheets", "v4", credentials=creds)
        return self._service

    def read_sheet(self, range_name: str) -> list[list]:
        """Read values from a sheet range."""
        service = self._get_service()
        result = service.spreadsheets().values().get(
            spreadsheetId=self.spreadsheet_id,
            range=range_name,
        ).execute()
        return result.get("values", [])

    def write_sheet(self, range_name: str, values: list[list], value_input_option: str = "RAW") -> dict:
        """Write values to a sheet range."""
        service = self._get_service()
        body = {"values": values}
        result = service.spreadsheets().values().update(
            spreadsheetId=self.spreadsheet_id,
            range=range_name,
            valueInputOption=value_input_option,
            body=body,
        ).execute()
        return result

    def append_sheet(self, range_name: str, values: list[list], value_input_option: str = "RAW") -> dict:
        """Append values to a sheet."""
        service = self._get_service()
        body = {"values": values}
        result = service.spreadsheets().values().append(
            spreadsheetId=self.spreadsheet_id,
            range=range_name,
            valueInputOption=value_input_option,
            insertDataOption="INSERT_ROWS",
            body=body,
        ).execute()
        return result

    def batch_update(self, requests: list[dict]) -> dict:
        """Batch update spreadsheet."""
        service = self._get_service()
        body = {"requests": requests}
        result = service.spreadsheets().batchUpdate(
            spreadsheetId=self.spreadsheet_id,
            body=body,
        ).execute()
        return result

    def ensure_sheet_exists(self, sheet_name: str, headers: list[str] | None = None) -> int:
        """Ensure a sheet exists, create if not. Returns sheet ID."""
        service = self._get_service()

        # Get current sheets
        spreadsheet = service.spreadsheets().get(spreadsheetId=self.spreadsheet_id).execute()
        sheets = spreadsheet.get("sheets", [])
        sheet_id = None

        for sheet in sheets:
            if sheet["properties"]["title"] == sheet_name:
                sheet_id = sheet["properties"]["sheetId"]
                break

        if sheet_id is None:
            # Create new sheet
            request = {
                "addSheet": {
                    "properties": {
                        "title": sheet_name,
                        "gridProperties": {"rowCount": 1000, "columnCount": 26},
                    }
                }
            }
            result = self.batch_update([request])
            sheet_id = result["replies"][0]["addSheet"]["properties"]["sheetId"]

            # Write headers if provided
            if headers:
                self.write_sheet(f"{sheet_name}!A1", [headers])

        return sheet_id


# ============================================================================
# Sync Tasks
# ============================================================================

@task(retries=3, retry_delay_seconds=60)
async def sync_neri_to_sheets(days: int = 30) -> int:
    """Sync NERI snapshots to Google Sheets."""
    logger = get_logger()

    if not settings.google_sheets_id or not settings.google_drive_credentials_path:
        logger.warning("Google Sheets not configured, skipping NERI sync")
        return 0

    client = SheetsClient()
    client.ensure_sheet_exists("NERI_History", [
        "Date", "As_Of", "NERI", "Uncertainty", "Model_Version",
        "Breakdown_JSON", "Probability_Bands_JSON", "Top_Drivers_JSON", "Sources_Used_JSON"
    ])

    cutoff = datetime.now(UTC) - timedelta(days=days)

    async with get_session() as session:
        stmt = select(NeriSnapshot).where(
            NeriSnapshot.timestamp >= cutoff
        ).order_by(NeriSnapshot.timestamp)
        result = await session.execute(stmt)
        snapshots = result.scalars().all()

    if not snapshots:
        logger.info("No NERI snapshots to sync")
        return 0

    # Read existing to avoid duplicates
    existing = client.read_sheet("NERI_History!A:A")
    existing_dates = {row[0] for row in existing[1:] if row}  # Skip header

    rows = []
    for snap in snapshots:
        date_str = snap.timestamp.strftime("%Y-%m-%d")
        if date_str in existing_dates:
            continue

        rows.append([
            date_str,
            snap.as_of.isoformat(),
            snap.neri_value,
            snap.uncertainty,
            snap.model_version,
            json.dumps(snap.breakdown),
            json.dumps(snap.probability_bands),
            json.dumps(snap.top_drivers),
            json.dumps(snap.sources_used),
        ])

    if rows:
        client.append_sheet("NERI_History!A:I", rows)
        logger.info(f"Synced {len(rows)} NERI snapshots to Sheets")

    return len(rows)


@task(retries=3, retry_delay_seconds=60)
async def sync_indicators_to_sheets(days: int = 7) -> int:
    """Sync latest indicator values to Google Sheets."""
    logger = get_logger()

    if not settings.google_sheets_id or not settings.google_drive_credentials_path:
        logger.warning("Google Sheets not configured, skipping indicators sync")
        return 0

    client = SheetsClient()
    client.ensure_sheet_exists("Indicators_Latest", [
        "Indicator", "Entity_Type", "Entity_ID", "Date", "Value", "Normalized", "Uncertainty", "As_Of"
    ])

    cutoff = datetime.now(UTC) - timedelta(days=days)

    async with get_session() as session:
        stmt = select(IndicatorValue).where(
            IndicatorValue.timestamp >= cutoff
        ).order_by(IndicatorValue.indicator_id, IndicatorValue.timestamp.desc())
        result = await session.execute(stmt)
        values = result.scalars().all()

    if not values:
        logger.info("No indicator values to sync")
        return 0

    # Read existing
    existing = client.read_sheet("Indicators_Latest!A:D")
    existing_keys = set()
    for row in existing[1:]:
        if len(row) >= 4:
            existing_keys.add((row[0], row[1], row[2], row[3]))

    rows = []
    for val in values:
        key = (val.indicator_id, val.entity_type, val.entity_id, val.timestamp.strftime("%Y-%m-%d"))
        if key in existing_keys:
            continue

        rows.append([
            val.indicator_id,
            val.entity_type,
            val.entity_id,
            val.timestamp.strftime("%Y-%m-%d"),
            val.value,
            val.normalized_value or "",
            val.uncertainty or "",
            val.as_of.isoformat(),
        ])

    if rows:
        client.append_sheet("Indicators_Latest!A:H", rows)
        logger.info(f"Synced {len(rows)} indicator values to Sheets")

    return len(rows)


@task(retries=3, retry_delay_seconds=60)
async def sync_source_health_to_sheets() -> int:
    """Sync source health to Google Sheets."""
    logger = get_logger()

    if not settings.google_sheets_id or not settings.google_drive_credentials_path:
        logger.warning("Google Sheets not configured, skipping source health sync")
        return 0

    client = SheetsClient()
    client.ensure_sheet_exists("Source_Health", [
        "Source_ID", "Checked_At", "Last_Event", "Freshness_Hours",
        "Within_SLA", "Event_Count_24h", "Status", "Error_Message"
    ])

    async with get_session() as session:
        # Get latest health per source
        stmt = select(SourceHealth).order_by(
            SourceHealth.source_id, SourceHealth.checked_at.desc()
        )
        result = await session.execute(stmt)
        all_health = result.scalars().all()

        # Deduplicate by source_id (keep latest)
        seen = set()
        latest_health = []
        for h in all_health:
            if h.source_id not in seen:
                seen.add(h.source_id)
                latest_health.append(h)

    # Overwrite entire sheet (small dataset)
    rows = []
    for h in latest_health:
        rows.append([
            h.source_id,
            h.checked_at.isoformat(),
            h.last_event_timestamp.isoformat() if h.last_event_timestamp else "",
            h.freshness_hours or "",
            "YES" if h.within_sla else "NO",
            h.event_count_24h,
            h.status.value,
            h.error_message or "",
        ])

    if rows:
        client.write_sheet("Source_Health!A:H", [["Source_ID", "Checked_At", "Last_Event", "Freshness_Hours", "Within_SLA", "Event_Count_24h", "Status", "Error_Message"]] + rows)
        logger.info(f"Synced {len(rows)} source health records to Sheets")

    return len(rows)


@task(retries=3, retry_delay_seconds=60)
async def sync_sources_registry_to_sheets() -> int:
    """Sync source registry to Google Sheets."""
    logger = get_logger()

    if not settings.google_sheets_id or not settings.google_drive_credentials_path:
        logger.warning("Google Sheets not configured, skipping registry sync")
        return 0

    client = SheetsClient()
    client.ensure_sheet_exists("Source_Registry", [
        "ID", "Name", "Category", "Tier", "Access_Method", "Auth", "Rate_Limit",
        "Cost_USD_Month", "License", "Commercial_Use", "Attribution_Required",
        "Update_Cadence", "Reliability_Score", "State_Media", "Indicators_Fed",
        "Last_Verified", "Status", "Config_JSON"
    ])

    async with get_session() as session:
        stmt = select(Source).order_by(Source.tier, Source.category, Source.id)
        result = await session.execute(stmt)
        sources = result.scalars().all()

    rows = []
    for s in sources:
        rows.append([
            s.id,
            s.name,
            s.category,
            s.tier.value,
            s.access_method,
            s.auth or "",
            s.rate_limit or "",
            s.cost_usd_month,
            s.license or "",
            s.commercial_use,
            "YES" if s.attribution_required else "NO",
            s.update_cadence or "",
            s.reliability_score,
            "YES" if s.state_media_flag else "NO",
            ", ".join(s.indicators_fed),
            s.last_verified or "",
            s.status.value,
            json.dumps(s.config),
        ])

    if rows:
        client.write_sheet("Source_Registry!A:R", [["ID", "Name", "Category", "Tier", "Access_Method", "Auth", "Rate_Limit", "Cost_USD_Month", "License", "Commercial_Use", "Attribution_Required", "Update_Cadence", "Reliability_Score", "State_Media", "Indicators_Fed", "Last_Verified", "Status", "Config_JSON"]] + rows)
        logger.info(f"Synced {len(rows)} source registry entries to Sheets")

    return len(rows)


# ============================================================================
# Main Sync Flow
# ============================================================================

@flow(name="sync-to-sheets", description="Sync all data to Google Sheets")
async def sync_to_sheets_flow(days: int = 30) -> dict[str, int]:
    """Sync NERI, indicators, source health, and registry to Google Sheets."""
    logger = get_logger()
    logger.info("Starting sync to Google Sheets")

    await init_db()

    results = {}

    try:
        results["neri"] = await sync_neri_to_sheets(days)
    except Exception as e:
        logger.error(f"NERI sync failed: {e}")
        results["neri"] = 0

    try:
        results["indicators"] = await sync_indicators_to_sheets(min(days, 7))
    except Exception as e:
        logger.error(f"Indicators sync failed: {e}")
        results["indicators"] = 0

    try:
        results["source_health"] = await sync_source_health_to_sheets()
    except Exception as e:
        logger.error(f"Source health sync failed: {e}")
        results["source_health"] = 0

    try:
        results["source_registry"] = await sync_sources_registry_to_sheets()
    except Exception as e:
        logger.error(f"Source registry sync failed: {e}")
        results["source_registry"] = 0

    logger.info(f"Sheets sync complete: {results}")
    return results


@flow(name="sync-from-sheets", description="Read data from Google Sheets (for recovery)")
async def sync_from_sheets_flow(sheet_name: str) -> list[list]:
    """Read data from a Google Sheet."""
    logger = get_logger()

    if not settings.google_sheets_id or not settings.google_drive_credentials_path:
        logger.warning("Google Sheets not configured")
        return []

    client = SheetsClient()
    data = client.read_sheet(f"{sheet_name}!A:Z")
    logger.info(f"Read {len(data)} rows from {sheet_name}")
    return data


if __name__ == "__main__":
    import asyncio
    asyncio.run(sync_to_sheets_flow())
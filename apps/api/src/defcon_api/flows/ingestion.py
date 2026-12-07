"""
DEFCON ATLAS — Prefect Ingestion Flows
P0 source ingestion: GDELT Events, RSS feeds (BBC, Al Jazeera, DW, IAEA), CISA KEV, FRED
"""
from __future__ import annotations

import hashlib
import json
import re
import uuid
from datetime import UTC, datetime, timedelta

import feedparser
import httpx
from prefect import flow, task
from prefect.logging import get_logger
from prefect.task_runners import ConcurrentTaskRunner
from sqlalchemy import select

from defcon_api.config import settings
from defcon_api.db import get_session, init_db
from defcon_api.models import (
    CredibilityLabel,
    NormalizedEvent,
    RawEvent,
    Source,
    SourceHealth,
    SourceStatus,
)

# ============================================================================
# Utility Functions
# ============================================================================

def compute_content_hash(content: dict | str) -> str:
    """Compute SHA256 hash of content for deduplication."""
    if isinstance(content, dict):
        content = json.dumps(content, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(content.encode()).hexdigest()


def clean_text(text: str | None) -> str | None:
    """Clean and normalize text content."""
    if not text:
        return None
    # Remove HTML tags
    text = re.sub(r"<[^>]+>", " ", text)
    # Normalize whitespace
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def extract_gdelt_event_code(code: str | None) -> str | None:
    """Extract CAMEO root code from GDELT event code."""
    if not code:
        return None
    # GDELT uses 4-digit CAMEO codes, return first 2 digits (root category)
    try:
        return code[:2]
    except (IndexError, TypeError):
        return None


# ============================================================================
# Source Fetch Tasks
# ============================================================================

@task(retries=3, retry_delay_seconds=30, timeout_seconds=300)
async def fetch_gdelt_events(date: str | None = None) -> list[dict]:
    """
    Fetch GDELT 2.0 Events for a given date.
    Date format: YYYYMMDD (defaults to yesterday)
    """
    logger = get_logger()

    if date is None:
        date = (datetime.now(UTC) - timedelta(days=1)).strftime("%Y%m%d")

    url = f"{settings.gdelt_base_url}/v2/events/{date}.export.CSV.zip"
    logger.info(f"Fetching GDELT events for {date} from {url}")

    async with httpx.AsyncClient(timeout=120.0) as client:
        response = await client.get(url)
        response.raise_for_status()

    # Parse CSV (GDELT format has no header)
    import csv
    import io
    import zipfile

    events = []
    with zipfile.ZipFile(io.BytesIO(response.content)) as z:
        csv_filename = z.namelist()[0]
        with z.open(csv_filename) as f:
            # GDELT column names (from codebook)
            columns = [
                "GLOBALEVENTID", "SQLDATE", "MonthYear", "Year", "FractionDate",
                "Actor1Code", "Actor1Name", "Actor1CountryCode", "Actor1KnownGroupCode",
                "Actor1EthnicCode", "Actor1Religion1Code", "Actor1Religion2Code",
                "Actor1Type1Code", "Actor1Type2Code", "Actor1Type3Code",
                "Actor2Code", "Actor2Name", "Actor2CountryCode", "Actor2KnownGroupCode",
                "Actor2EthnicCode", "Actor2Religion1Code", "Actor2Religion2Code",
                "Actor2Type1Code", "Actor2Type2Code", "Actor2Type3Code",
                "IsRootEvent", "EventCode", "EventBaseCode", "EventRootCode",
                "QuadClass", "GoldsteinScale", "NumMentions", "NumSources",
                "NumArticles", "AvgTone", "Actor1Geo_Type", "Actor1Geo_FullName",
                "Actor1Geo_CountryCode", "Actor1Geo_ADM1Code", "Actor1Geo_Lat",
                "Actor1Geo_Long", "Actor1Geo_FeatureID",
                "Actor2Geo_Type", "Actor2Geo_FullName", "Actor2Geo_CountryCode",
                "Actor2Geo_ADM1Code", "Actor2Geo_Lat", "Actor2Geo_Long",
                "Actor2Geo_FeatureID", "ActionGeo_Type", "ActionGeo_FullName",
                "ActionGeo_CountryCode", "ActionGeo_ADM1Code", "ActionGeo_Lat",
                "ActionGeo_Long", "ActionGeo_FeatureID", "DATEADDED", "SOURCEURL"
            ]

            reader = csv.DictReader(io.TextIOWrapper(f, encoding="utf-8", errors="ignore"), fieldnames=columns)
            for row in reader:
                # Filter for nuclear-relevant events
                event_code = row.get("EventRootCode", "")
                if event_code not in ("06", "07", "08", "09", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "20"):
                    # Keep conflict, crisis, and military codes
                    # 06=Conflict, 07=Threaten, 08=Protest, 09=Exhibit Force,
                    # 10=Coerce, 11=Assault, 12=Fight, 13=Unconventional Violence,
                    # 14=Unconventional Mass Violence, 15=Infrastructure,
                    # 16=Territorial, 17=Diplomatic, 18=Judicial, 19=Economic, 20=Political
                    pass  # Keep all for now, filter in enrichment

                events.append(dict(row))

    logger.info(f"Fetched {len(events)} GDELT events for {date}")
    return events


@task(retries=3, retry_delay_seconds=30, timeout_seconds=120)
async def fetch_rss_feed(source_id: str, feed_url: str) -> list[dict]:
    """Fetch and parse RSS feed."""
    logger = get_logger()
    logger.info(f"Fetching RSS feed {source_id} from {feed_url}")

    async with httpx.AsyncClient(timeout=60.0, follow_redirects=True) as client:
        response = await client.get(feed_url)
        response.raise_for_status()

    feed = feedparser.parse(response.text)

    events = []
    for entry in feed.entries:
        event = {
            "source_id": source_id,
            "title": entry.get("title", ""),
            "link": entry.get("link", ""),
            "published": entry.get("published", entry.get("updated", "")),
            "summary": entry.get("summary", entry.get("description", "")),
            "author": entry.get("author", ""),
            "tags": [tag.term for tag in entry.get("tags", [])],
        }
        events.append(event)

    logger.info(f"Fetched {len(events)} entries from {source_id}")
    return events


@task(retries=3, retry_delay_seconds=30, timeout_seconds=120)
async def fetch_cisa_kev() -> list[dict]:
    """Fetch CISA Known Exploited Vulnerabilities catalog."""
    logger = get_logger()
    url = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json"

    logger.info(f"Fetching CISA KEV from {url}")

    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.get(url)
        response.raise_for_status()

    data = response.json()
    vulnerabilities = data.get("vulnerabilities", [])

    logger.info(f"Fetched {len(vulnerabilities)} CISA KEV entries")
    return vulnerabilities


@task(retries=3, retry_delay_seconds=30, timeout_seconds=120)
async def fetch_fred_series(series_ids: list[str]) -> list[dict]:
    """Fetch FRED economic series data."""
    logger = get_logger()

    if not settings.fred_api_key:
        logger.warning("FRED_API_KEY not set, skipping FRED fetch")
        return []

    base_url = "https://api.stlouisfed.org/fred/series/observations"
    all_observations = []

    async with httpx.AsyncClient(timeout=60.0) as client:
        for series_id in series_ids:
            params = {
                "series_id": series_id,
                "api_key": settings.fred_api_key,
                "file_type": "json",
                "observation_start": (datetime.now(UTC) - timedelta(days=730)).strftime("%Y-%m-%d"),
            }
            response = await client.get(base_url, params=params)
            response.raise_for_status()
            data = response.json()
            observations = data.get("observations", [])
            for obs in observations:
                obs["series_id"] = series_id
            all_observations.extend(observations)

    logger.info(f"Fetched {len(all_observations)} FRED observations")
    return all_observations


# ============================================================================
# Normalization Tasks
# ============================================================================

@task
async def normalize_gdelt_events(raw_events: list[dict], source_id: str, raw_event_map: dict[str, uuid.UUID] | None = None) -> list[dict]:
    """Normalize GDELT events to unified schema."""
    logger = get_logger()
    normalized = []

    for raw in raw_events:
        try:
            content_hash = compute_content_hash(raw)
            raw_event_id = raw_event_map.get(content_hash) if raw_event_map is not None else uuid.uuid4()
            if not raw_event_id:
                logger.warning(f"No raw_event_id found for GDELT event {raw.get('GLOBALEVENTID')}")
                continue
            # Parse timestamp
            sql_date = raw.get("SQLDATE", "")
            if len(sql_date) == 8:
                event_ts = datetime.strptime(sql_date, "%Y%m%d").replace(tzinfo=UTC)
            else:
                event_ts = datetime.now(UTC)

            # Extract actors
            actors = []
            for prefix in ["Actor1", "Actor2"]:
                name = raw.get(f"{prefix}Name", "").strip()
                code = raw.get(f"{prefix}Code", "").strip()
                country = raw.get(f"{prefix}CountryCode", "").strip()
                if name:
                    actors.append(f"{name} ({code})" if code else name)
                elif country:
                    actors.append(country)

            # Location (action geo preferred)
            lat = None
            lon = None
            country_iso = None
            for prefix in ["ActionGeo", "Actor1Geo", "Actor2Geo"]:
                lat_str = raw.get(f"{prefix}_Lat", "").strip()
                lon_str = raw.get(f"{prefix}_Long", "").strip()
                cc = raw.get(f"{prefix}_CountryCode", "").strip()
                if lat_str and lon_str:
                    try:
                        lat = float(lat_str)
                        lon = float(lon_str)
                        country_iso = cc or country_iso
                        break
                    except ValueError:
                        continue

            # Tone: GDELT AvgTone is -100 to +100
            tone = None
            tone_str = raw.get("AvgTone", "").strip()
            if tone_str:
                try:
                    tone = float(tone_str)
                except ValueError:
                    pass

            # Event code (CAMEO root)
            event_code = extract_gdelt_event_code(raw.get("EventRootCode"))

            # Indicator tags based on event code
            indicator_tags = []
            if event_code in ("06", "11", "12", "13", "14"):
                indicator_tags.append("direct_clash")
            if event_code in ("07", "09", "10"):
                indicator_tags.append("nuclear_rhetoric")
            if event_code in ("16", "17", "18", "19", "20"):
                indicator_tags.append("proxy_war")
            if event_code in ("08", "15"):
                indicator_tags.append("mobilization")

            # Build text for embedding
            text_parts = []
            if raw.get("Actor1Name"):
                text_parts.append(f"Actor 1: {raw['Actor1Name']}")
            if raw.get("Actor2Name"):
                text_parts.append(f"Actor 2: {raw['Actor2Name']}")
            if raw.get("EventCode"):
                text_parts.append(f"Event: {raw['EventCode']}")
            if raw.get("GoldsteinScale"):
                text_parts.append(f"Goldstein: {raw['GoldsteinScale']}")
            text = " | ".join(text_parts)

            normalized.append({
                "source_id": source_id,
                "external_id": raw.get("GLOBALEVENTID"),
                "timestamp": event_ts,
                "language": "en",
                "text": text,
                "actors": actors,
                "country_iso": country_iso,
                "lat": lat,
                "lon": lon,
                "event_code": event_code,
                "tone": tone,
                "indicator_tags": indicator_tags,
                "credibility_score": 0.7,  # GDELT baseline
                "corroboration_count": int(raw.get("NumSources", 1)),
                "raw_event_id": raw_event_id,
            })
        except Exception as e:
            logger.warning(f"Failed to normalize GDELT event: {e}")
            continue

    logger.info(f"Normalized {len(normalized)} GDELT events")
    return normalized


@task
async def normalize_rss_entries(raw_entries: list[dict], source_id: str, source_config: dict, raw_event_map: dict[str, uuid.UUID] | None = None) -> list[dict]:
    """Normalize RSS entries to unified schema."""
    logger = get_logger()
    normalized = []

    state_media = source_config.get("state_media_flag", False)
    base_credibility = 0.6 if state_media else 0.75

    for raw in raw_entries:
        try:
            content_hash = compute_content_hash(raw)
            raw_event_id = raw_event_map.get(content_hash) if raw_event_map is not None else uuid.uuid4()
            if not raw_event_id:
                logger.warning(f"No raw_event_id found for RSS entry {raw.get('link')}")
                continue
            # Parse timestamp
            published = raw.get("published", "")
            event_ts = datetime.now(UTC)
            for fmt in ("%a, %d %b %Y %H:%M:%S %Z", "%a, %d %b %Y %H:%M:%S %z", "%Y-%m-%dT%H:%M:%S%z", "%Y-%m-%d"):
                try:
                    event_ts = datetime.strptime(published, fmt)
                    if event_ts.tzinfo is None:
                        event_ts = event_ts.replace(tzinfo=UTC)
                    break
                except ValueError:
                    continue

            # Extract text
            title = clean_text(raw.get("title", ""))
            summary = clean_text(raw.get("summary", ""))
            text = f"{title}. {summary}" if summary else title

            # Simple keyword-based indicator tagging
            text_lower = (title + " " + summary).lower()
            indicator_tags = []

            nuclear_keywords = ["nuclear", "atomic", "warhead", "missile test", "icbm", "slbm", "nuclear weapon", "nuclear threat", "nuclear alert"]
            doctrine_keywords = ["doctrine", "posture", "declaratory policy", "no first use", "first strike"]
            alert_keywords = ["alert level", "defcon", "readiness", "high alert", "nuclear forces"]
            missile_keywords = ["missile launch", "ballistic missile", "cruise missile", "test launch", "flight test"]
            treaty_keywords = ["treaty", "npt", "ctbt", "tpnw", "new start", "arms control", "withdrawal", "violation"]
            mobilization_keywords = ["mobilization", "call up", "reserves", "deployment", "troop movement"]
            clash_keywords = ["clash", "skirmish", "firefight", "exchange of fire", "direct combat", "border clash"]
            proxy_keywords = ["proxy", "militia", "rebel group", "backed by", "supported by"]
            sanction_keywords = ["sanctions", "sanctioned", "embargo", "asset freeze", "financial restrictions"]
            cyber_keywords = ["cyberattack", "ransomware", "hack", "data breach", "critical infrastructure", "cisa", "kev"]

            keyword_map = {
                "nuclear_rhetoric": nuclear_keywords,
                "doctrine_change": doctrine_keywords,
                "alert_level": alert_keywords,
                "missile_test": missile_keywords,
                "treaty_status": treaty_keywords,
                "mobilization": mobilization_keywords,
                "direct_clash": clash_keywords,
                "proxy_war": proxy_keywords,
                "sanctions_intensity": sanction_keywords,
                "cyber_ci": cyber_keywords,
            }

            for tag, keywords in keyword_map.items():
                if any(kw in text_lower for kw in keywords):
                    indicator_tags.append(tag)

            # Try to extract country from title/summary
            country_iso = None
            # Simple heuristic: look for known country names
            countries = {
                "united states": "USA", "russia": "RUS", "china": "CHN", "india": "IND",
                "pakistan": "PAK", "north korea": "PRK", "iran": "IRN", "israel": "ISR",
                "france": "FRA", "uk": "GBR", "united kingdom": "GBR", "ukraine": "UKR",
                "korea": "KOR", "japan": "JPN", "taiwan": "TWN", "syria": "SYR",
                "nato": "NATO", "eu": "EUE", "un": "UNO",
            }
            for name, iso in countries.items():
                if name in text_lower:
                    country_iso = iso
                    break

            normalized.append({
                "source_id": source_id,
                "external_id": raw.get("link"),
                "timestamp": event_ts,
                "language": "en",
                "text": text,
                "actors": [],
                "country_iso": country_iso,
                "lat": None,
                "lon": None,
                "event_code": None,
                "tone": None,
                "indicator_tags": indicator_tags,
                "credibility_score": base_credibility,
                "corroboration_count": 1,
                "raw_event_id": raw_event_id,
            })
        except Exception as e:
            logger.warning(f"Failed to normalize RSS entry: {e}")
            continue

    logger.info(f"Normalized {len(normalized)} RSS entries from {source_id}")
    return normalized


@task
async def normalize_cisa_kev(raw_vulns: list[dict], source_id: str, raw_event_map: dict[str, uuid.UUID] | None = None) -> list[dict]:
    """Normalize CISA KEV entries."""
    logger = get_logger()
    normalized = []

    for raw in raw_vulns:
        try:
            content_hash = compute_content_hash(raw)
            raw_event_id = raw_event_map.get(content_hash) if raw_event_map is not None else uuid.uuid4()
            if not raw_event_id:
                logger.warning(f"No raw_event_id found for CISA KEV {raw.get('cveID')}")
                continue
            # Parse date added
            date_added = raw.get("dateAdded", "")
            event_ts = datetime.now(UTC)
            for fmt in ("%Y-%m-%d", "%Y/%m/%d"):
                try:
                    event_ts = datetime.strptime(date_added, fmt).replace(tzinfo=UTC)
                    break
                except ValueError:
                    continue

            text = f"CISA KEV: {raw.get('vulnerabilityName', '')} - {raw.get('shortDescription', '')}"

            normalized.append({
                "source_id": source_id,
                "external_id": raw.get("cveID"),
                "timestamp": event_ts,
                "language": "en",
                "text": text,
                "actors": [],
                "country_iso": None,
                "lat": None,
                "lon": None,
                "event_code": None,
                "tone": -50,  # Negative tone for vulnerabilities
                "indicator_tags": ["cyber_ci"],
                "credibility_score": 0.95,
                "corroboration_count": 1,
                "raw_event_id": raw_event_id,
            })
        except Exception as e:
            logger.warning(f"Failed to normalize CISA KEV: {e}")
            continue

    logger.info(f"Normalized {len(normalized)} CISA KEV entries")
    return normalized


@task
async def normalize_fred_observations(raw_obs: list[dict], source_id: str, raw_event_map: dict[str, uuid.UUID] | None = None) -> list[dict]:
    """Normalize FRED observations."""
    logger = get_logger()
    normalized = []

    series_names = {
        "VIXCLS": "VIX Volatility Index",
        "GOLDAMGBD228NLBM": "Gold Price",
        "DGS10": "10-Year Treasury Yield",
    }

    for raw in raw_obs:
        try:
            content_hash = compute_content_hash(raw)
            raw_event_id = raw_event_map.get(content_hash) if raw_event_map is not None else uuid.uuid4()
            if not raw_event_id:
                logger.warning(f"No raw_event_id found for FRED observation {raw.get('series_id')}_{raw.get('date')}")
                continue
            date_str = raw.get("date", "")
            event_ts = datetime.strptime(date_str, "%Y-%m-%d").replace(tzinfo=UTC)
            value = raw.get("value", ".")
            if value == ".":
                continue
            value = float(value)

            series_id = raw.get("series_id", "")
            series_name = series_names.get(series_id, series_id)

            # Only create events for significant moves (simplified)
            text = f"FRED: {series_name} = {value} on {date_str}"

            indicator_tags = []
            if series_id == "VIXCLS":
                indicator_tags.append("economic_stress")
            elif series_id == "GOLDAMGBD228NLBM":
                indicator_tags.append("resource_shocks")
            elif series_id == "DGS10":
                indicator_tags.append("economic_stress")

            normalized.append({
                "source_id": source_id,
                "external_id": f"{series_id}_{date_str}",
                "timestamp": event_ts,
                "language": "en",
                "text": text,
                "actors": [],
                "country_iso": "USA",
                "lat": 39.8283,
                "lon": -98.5795,
                "event_code": None,
                "tone": None,
                "indicator_tags": indicator_tags,
                "credibility_score": 0.99,
                "corroboration_count": 1,
                "raw_event_id": raw_event_id,
            })
        except Exception as e:
            logger.warning(f"Failed to normalize FRED observation: {e}")
            continue

    logger.info(f"Normalized {len(normalized)} FRED observations")
    return normalized


# ============================================================================
# Storage Tasks
# ============================================================================

@task
async def store_raw_events(source_id: str, raw_events: list[dict]) -> list[dict]:
    """Store raw events in raw zone with content hashes. Returns list of {content_hash, raw_event_id}."""
    logger = get_logger()
    stored = []

    async with get_session() as session:
        for raw in raw_events:
            content_hash = compute_content_hash(raw)

            # Check if already exists
            existing = await session.execute(
                select(RawEvent).where(RawEvent.content_hash == content_hash)
            )
            existing_event = existing.scalar_one_or_none()
            if existing_event:
                stored.append({"content_hash": content_hash, "raw_event_id": existing_event.id})
                continue

            # Parse event timestamp if available
            event_ts = None
            for key in ["SQLDATE", "published", "dateAdded", "date"]:
                if key in raw and raw[key]:
                    val = raw[key]
                    for fmt in ("%Y%m%d", "%a, %d %b %Y %H:%M:%S %Z", "%Y-%m-%d", "%Y/%m/%d"):
                        try:
                            event_ts = datetime.strptime(str(val), fmt).replace(tzinfo=UTC)
                            break
                        except ValueError:
                            continue
                    if event_ts:
                        break

            raw_event = RawEvent(
                source_id=source_id,
                url=raw.get("link") or raw.get("SOURCEURL"),
                event_timestamp=event_ts,
                content_hash=content_hash,
                raw_payload=raw,
                language=raw.get("language", "en"),
            )
            session.add(raw_event)
            await session.flush()  # Get the ID
            stored.append({"content_hash": content_hash, "raw_event_id": raw_event.id})

        await session.commit()

    logger.info(f"Stored {len(stored)} raw events for {source_id}")
    return stored


@task
async def store_normalized_events(normalized_events: list[dict]) -> int:
    """Store normalized events."""
    logger = get_logger()
    stored = 0

    async with get_session() as session:
        for norm in normalized_events:
            # Check if already exists (source_id + external_id)
            if norm.get("external_id"):
                existing = await session.execute(
                    select(NormalizedEvent).where(
                        NormalizedEvent.source_id == norm["source_id"],
                        NormalizedEvent.external_id == norm["external_id"],
                    )
                )
                if existing.scalar_one_or_none():
                    continue

            norm_event = NormalizedEvent(
                raw_event_id=norm["raw_event_id"],
                source_id=norm["source_id"],
                external_id=norm.get("external_id"),
                timestamp=norm["timestamp"],
                language=norm.get("language"),
                text=norm.get("text"),
                actors=norm.get("actors", []),
                country_iso=norm.get("country_iso"),
                lat=norm.get("lat"),
                lon=norm.get("lon"),
                event_code=norm.get("event_code"),
                tone=norm.get("tone"),
                indicator_tags=norm.get("indicator_tags", []),
                credibility_score=norm.get("credibility_score", 0.5),
                corroboration_count=norm.get("corroboration_count", 1),
                credibility_label=CredibilityLabel.UNVERIFIED,
            )
            session.add(norm_event)
            stored += 1

        await session.commit()

    logger.info(f"Stored {stored} normalized events")
    return stored


@task
async def update_source_health(source_id: str, event_count: int, error: str | None = None) -> None:
    """Update source health metrics."""
    logger = get_logger()

    async with get_session() as session:
        # Get source SLA
        source = await session.execute(select(Source).where(Source.id == source_id))
        source_obj = source.scalar_one_or_none()
        if not source_obj:
            return

        # Parse SLA from update_cadence (simplified: assume 24h for daily, 1h for continuous)
        sla_hours = 24.0
        if source_obj.update_cadence:
            if "continuous" in source_obj.update_cadence.lower() or "real-time" in source_obj.update_cadence.lower():
                sla_hours = 1.0
            elif "hourly" in source_obj.update_cadence.lower():
                sla_hours = 2.0
            elif "daily" in source_obj.update_cadence.lower():
                sla_hours = 25.0

        # Get latest event timestamp
        from defcon_api.models import NormalizedEvent
        latest = await session.execute(
            select(NormalizedEvent.timestamp)
            .where(NormalizedEvent.source_id == source_id)
            .order_by(NormalizedEvent.timestamp.desc())
            .limit(1)
        )
        last_event_ts = latest.scalar_one_or_none()

        freshness_hours = None
        within_sla = True
        if last_event_ts:
            freshness_hours = (datetime.now(UTC) - last_event_ts).total_seconds() / 3600
            within_sla = freshness_hours <= sla_hours

        status = SourceStatus.ACTIVE
        if not within_sla:
            status = SourceStatus.STALE
        if error:
            status = SourceStatus.DEGRADED

        health = SourceHealth(
            source_id=source_id,
            last_event_timestamp=last_event_ts,
            freshness_hours=freshness_hours,
            within_sla=within_sla,
            event_count_24h=event_count,
            error_message=error,
            status=status,
        )
        session.add(health)

        # Update source status
        source_obj.status = status
        await session.commit()

    logger.info(f"Updated health for {source_id}: {status.value}, freshness={freshness_hours:.1f}h")


# ============================================================================
# Main Ingestion Flow
# ============================================================================

@flow(
    name="daily-ingestion",
    task_runner=ConcurrentTaskRunner(),
    description="Daily ingestion of all P0 sources",
)
async def daily_ingestion_flow(date: str | None = None) -> dict[str, int]:
    """
    Main daily ingestion flow.
    Fetches, normalizes, and stores data from all P0 sources.
    """
    logger = get_logger()
    logger.info("Starting daily ingestion flow")

    # Initialize database
    await init_db()

    results = {}

    # --- GDELT Events ---
    try:
        gdelt_raw = await fetch_gdelt_events(date)
        gdelt_stored = await store_raw_events("gdelt_events", gdelt_raw)
        gdelt_raw_map = {item["content_hash"]: item["raw_event_id"] for item in gdelt_stored}
        gdelt_norm = await normalize_gdelt_events(gdelt_raw, "gdelt_events", gdelt_raw_map)
        stored = await store_normalized_events(gdelt_norm)
        await update_source_health("gdelt_events", stored)
        results["gdelt_events"] = stored
    except Exception as e:
        logger.error(f"GDELT ingestion failed: {e}")
        await update_source_health("gdelt_events", 0, str(e))
        results["gdelt_events"] = 0

    # --- RSS Feeds ---
    rss_sources = [
        ("bbc_rss", "http://feeds.bbci.co.uk/news/world/rss.xml"),
        ("aljazeera_rss", "https://www.aljazeera.com/xml/rss/all.xml"),
        ("dw_rss", "https://rss.dw.com/rdf/rss-en-all"),
        ("iaea_rss", "https://www.iaea.org/rss.xml"),
    ]

    for source_id, feed_url in rss_sources:
        try:
            rss_raw = await fetch_rss_feed(source_id, feed_url)
            rss_stored = await store_raw_events(source_id, rss_raw)
            rss_raw_map = {item["content_hash"]: item["raw_event_id"] for item in rss_stored}
            # Get source config for state_media_flag
            async with get_session() as session:
                src = await session.execute(select(Source).where(Source.id == source_id))
                src_obj = src.scalar_one_or_none()
                config = src_obj.config if src_obj else {}
            rss_norm = await normalize_rss_entries(rss_raw, source_id, config, rss_raw_map)
            stored = await store_normalized_events(rss_norm)
            await update_source_health(source_id, stored)
            results[source_id] = stored
        except Exception as e:
            logger.error(f"{source_id} ingestion failed: {e}")
            await update_source_health(source_id, 0, str(e))
            results[source_id] = 0

    # --- CISA KEV ---
    try:
        cisa_raw = await fetch_cisa_kev()
        cisa_stored = await store_raw_events("cisa_kev", cisa_raw)
        cisa_raw_map = {item["content_hash"]: item["raw_event_id"] for item in cisa_stored}
        cisa_norm = await normalize_cisa_kev(cisa_raw, "cisa_kev", cisa_raw_map)
        stored = await store_normalized_events(cisa_norm)
        await update_source_health("cisa_kev", stored)
        results["cisa_kev"] = stored
    except Exception as e:
        logger.error(f"CISA KEV ingestion failed: {e}")
        await update_source_health("cisa_kev", 0, str(e))
        results["cisa_kev"] = 0

    # --- FRED ---
    try:
        fred_series = ["VIXCLS", "GOLDAMGBD228NLBM", "DGS10"]
        fred_raw = await fetch_fred_series(fred_series)
        fred_stored = await store_raw_events("fred", fred_raw)
        fred_raw_map = {item["content_hash"]: item["raw_event_id"] for item in fred_stored}
        fred_norm = await normalize_fred_observations(fred_raw, "fred", fred_raw_map)
        stored = await store_normalized_events(fred_norm)
        await update_source_health("fred", stored)
        results["fred"] = stored
    except Exception as e:
        logger.error(f"FRED ingestion failed: {e}")
        await update_source_health("fred", 0, str(e))
        results["fred"] = 0

    logger.info(f"Daily ingestion complete: {results}")
    return results


@flow(name="backfill-gdelt", description="Backfill GDELT events for date range")
async def backfill_gdelt_flow(start_date: str, end_date: str) -> dict:
    """Backfill GDELT events for a date range (YYYYMMDD format)."""
    logger = get_logger()
    await init_db()

    start = datetime.strptime(start_date, "%Y%m%d")
    end = datetime.strptime(end_date, "%Y%m%d")

    total = 0
    current = start
    while current <= end:
        date_str = current.strftime("%Y%m%d")
        try:
            gdelt_raw = await fetch_gdelt_events(date_str)
            gdelt_stored = await store_raw_events("gdelt_events", gdelt_raw)
            gdelt_raw_map = {item["content_hash"]: item["raw_event_id"] for item in gdelt_stored}
            gdelt_norm = await normalize_gdelt_events(gdelt_raw, "gdelt_events", gdelt_raw_map)
            stored = await store_normalized_events(gdelt_norm)
            total += stored
            logger.info(f"Backfilled {date_str}: {stored} events")
        except Exception as e:
            logger.error(f"Backfill {date_str} failed: {e}")
        current += timedelta(days=1)

    return {"total_events": total, "date_range": f"{start_date} to {end_date}"}


if __name__ == "__main__":
    import asyncio
    asyncio.run(daily_ingestion_flow())
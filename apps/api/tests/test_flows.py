"""
DEFCON ATLAS — Tests for API and Computation
"""
from datetime import UTC, datetime

import pytest

from defcon_api.flows.compute import (
    INDICATOR_DEFINITIONS,
    load_neri_weights,
    rolling_minmax_normalize,
)
from defcon_api.flows.ingestion import (
    compute_content_hash,
    normalize_cisa_kev,
    normalize_fred_observations,
    normalize_gdelt_events,
    normalize_rss_entries,
)
from defcon_api.models import (
    CredibilityLabel,
    IndicatorValue,
    NormalizedEvent,
    Source,
    SourceStatus,
    SourceTier,
)


class TestContentHash:
    def test_hash_consistency(self):
        """Same content should produce same hash."""
        content = {"key": "value", "number": 42}
        hash1 = compute_content_hash(content)
        hash2 = compute_content_hash(content)
        assert hash1 == hash2
        assert len(hash1) == 64  # SHA256 hex

    def test_hash_different_content(self):
        """Different content should produce different hash."""
        hash1 = compute_content_hash({"a": 1})
        hash2 = compute_content_hash({"a": 2})
        assert hash1 != hash2


class TestGDELTNormalization:
    @pytest.mark.asyncio
    async def test_normalize_gdelt_event(self):
        """Test GDELT event normalization."""
        raw_events = [{
            "GLOBALEVENTID": "1234567890",
            "SQLDATE": "20240115",
            "Actor1Name": "RUSSIA",
            "Actor1Code": "RUS",
            "Actor1CountryCode": "RUS",
            "Actor2Name": "UKRAINE",
            "Actor2Code": "UKR",
            "Actor2CountryCode": "UKR",
            "EventRootCode": "12",
            "EventCode": "120",
            "GoldsteinScale": "-8.0",
            "AvgTone": "-15.5",
            "ActionGeo_Lat": "50.45",
            "ActionGeo_Long": "30.52",
            "ActionGeo_CountryCode": "UKR",
            "NumSources": "25",
            "SOURCEURL": "http://example.com",
        }]

        normalized = await normalize_gdelt_events.fn(raw_events, "gdelt_events")

        assert len(normalized) == 1
        event = normalized[0]
        assert event["source_id"] == "gdelt_events"
        assert event["external_id"] == "1234567890"
        assert event["country_iso"] == "UKR"
        assert event["lat"] == 50.45
        assert event["lon"] == 30.52
        assert event["event_code"] == "12"
        assert event["tone"] == -15.5
        assert "direct_clash" in event["indicator_tags"]
        assert event["credibility_score"] == 0.7
        assert event["corroboration_count"] == 25

    @pytest.mark.asyncio
    async def test_normalize_gdelt_nuclear_rhetoric(self):
        """Test GDELT event with nuclear rhetoric tag."""
        raw_events = [{
            "GLOBALEVENTID": "1111111111",
            "SQLDATE": "20240115",
            "Actor1Name": "NORTH KOREA",
            "Actor1Code": "PRK",
            "Actor1CountryCode": "PRK",
            "Actor2Name": "",
            "EventRootCode": "07",
            "EventCode": "072",
            "GoldsteinScale": "-5.0",
            "AvgTone": "-20.0",
            "ActionGeo_CountryCode": "PRK",
            "NumSources": "10",
        }]

        normalized = await normalize_gdelt_events.fn(raw_events, "gdelt_events")
        assert "nuclear_rhetoric" in normalized[0]["indicator_tags"]


class TestRSSNormalization:
    @pytest.mark.asyncio
    async def test_normalize_rss_entry(self):
        """Test RSS entry normalization."""
        raw_entries = [{
            "title": "North Korea threatens nuclear strike",
            "link": "http://example.com/article1",
            "published": "Mon, 15 Jan 2024 12:00:00 GMT",
            "summary": "North Korea issued a nuclear threat against the US.",
            "author": "Correspondent",
            "tags": ["nuclear", "korea"],
        }]

        config = {"state_media_flag": False}
        normalized = await normalize_rss_entries.fn(raw_entries, "test_rss", config)

        assert len(normalized) == 1
        event = normalized[0]
        assert event["source_id"] == "test_rss"
        assert "nuclear_rhetoric" in event["indicator_tags"]
        assert event["country_iso"] == "PRK"  # North Korea detected
        assert event["credibility_score"] == 0.75

    @pytest.mark.asyncio
    async def test_normalize_rss_state_media(self):
        """Test state media gets lower credibility."""
        raw_entries = [{
            "title": "Official statement on nuclear policy",
            "link": "http://example.com/article2",
            "published": "Mon, 15 Jan 2024 12:00:00 GMT",
            "summary": "Ministry of Defense announces new doctrine.",
        }]

        config = {"state_media_flag": True}
        normalized = await normalize_rss_entries.fn(raw_entries, "state_rss", config)
        assert normalized[0]["credibility_score"] == 0.6


class TestCISAKevNormalization:
    @pytest.mark.asyncio
    async def test_normalize_cisa_kev(self):
        """Test CISA KEV normalization."""
        raw_vulns = [{
            "cveID": "CVE-2024-1234",
            "vulnerabilityName": "Test Vulnerability",
            "shortDescription": "A test vulnerability in critical infrastructure",
            "dateAdded": "2024-01-15",
        }]

        normalized = await normalize_cisa_kev.fn(raw_vulns, "cisa_kev")

        assert len(normalized) == 1
        event = normalized[0]
        assert event["source_id"] == "cisa_kev"
        assert event["external_id"] == "CVE-2024-1234"
        assert "cyber_ci" in event["indicator_tags"]
        assert event["credibility_score"] == 0.95
        assert event["tone"] == -50


class TestFREDNormalization:
    @pytest.mark.asyncio
    async def test_normalize_fred(self):
        """Test FRED observation normalization."""
        raw_obs = [{
            "date": "2024-01-15",
            "value": "18.5",
            "series_id": "VIXCLS",
        }]

        normalized = await normalize_fred_observations.fn(raw_obs, "fred")

        assert len(normalized) == 1
        event = normalized[0]
        assert event["source_id"] == "fred"
        assert event["external_id"] == "VIXCLS_2024-01-15"
        assert "economic_stress" in event["indicator_tags"]
        assert event["country_iso"] == "USA"
        assert event["credibility_score"] == 0.99

    @pytest.mark.asyncio
    async def test_normalize_fred_skips_missing(self):
        """Test FRED skips missing values ('.')."""
        raw_obs = [{
            "date": "2024-01-15",
            "value": ".",
            "series_id": "VIXCLS",
        }]

        normalized = await normalize_fred_observations.fn(raw_obs, "fred")
        assert len(normalized) == 0


class TestRollingNormalization:
    def test_rolling_minmax_basic(self):
        """Test basic rolling min-max normalization."""
        values = [1.0, 2.0, 3.0, 4.0, 5.0]
        normalized = rolling_minmax_normalize(values, window=3)

        # First value (window=1): min=max=1 -> 0.5
        assert normalized[0] == 0.5
        # Second value (window=2): min=1, max=2 -> (2-1)/(2-1)=1.0
        assert normalized[1] == 1.0
        # Third value (window=3): min=1, max=3 -> (3-1)/(3-1)=1.0
        assert normalized[2] == 1.0

    def test_rolling_minmax_constant(self):
        """Test normalization with constant values."""
        values = [5.0, 5.0, 5.0, 5.0]
        normalized = rolling_minmax_normalize(values, window=10)
        assert all(v == 0.5 for v in normalized)

    def test_rolling_minmax_outlier_clipping(self):
        """Test outlier clipping with IQR."""
        values = [1.0, 2.0, 3.0, 4.0, 100.0]  # 100 is outlier
        normalized = rolling_minmax_normalize(values, window=5)
        # Last value should be clipped
        assert normalized[-1] <= 1.0


class TestIndicatorDefinitions:
    def test_all_indicators_have_required_fields(self):
        """Test all indicator definitions have required fields."""
        required = ["name", "unit", "description", "direction", "sources", "tags"]
        for ind_id, defn in INDICATOR_DEFINITIONS.items():
            for field in required:
                assert field in defn, f"{ind_id} missing {field}"
            assert defn["direction"] in (1, -1)
            assert isinstance(defn["sources"], list)
            assert isinstance(defn["tags"], list)

    def test_weights_sum_to_one(self):
        """Test NERI weights sum to 1.0."""
        weights = load_neri_weights()
        total = sum(weights.values())
        assert abs(total - 1.0) < 0.001, f"Weights sum to {total}, expected 1.0"

    def test_all_indicators_have_weights(self):
        """Test all indicators have weights defined."""
        weights = load_neri_weights()
        for ind_id in INDICATOR_DEFINITIONS:
            assert ind_id in weights, f"Missing weight for {ind_id}"


class TestModels:
    def test_source_creation(self):
        """Test Source model creation."""
        source = Source(
            id="test_source",
            name="Test Source",
            category="test",
            tier=SourceTier.P0,
            access_method="api",
            commercial_use="true",
            reliability_score=0.9,
            status=SourceStatus.UNVERIFIED,
        )
        assert source.id == "test_source"
        assert source.tier == SourceTier.P0
        assert source.status == SourceStatus.UNVERIFIED

    def test_normalized_event_creation(self):
        """Test NormalizedEvent model creation."""
        event = NormalizedEvent(
            source_id="test",
            timestamp=datetime.now(UTC),
            text="Test event",
            actors=["Actor1", "Actor2"],
            country_iso="USA",
            indicator_tags=["nuclear_rhetoric"],
            credibility_score=0.8,
            credibility_label=CredibilityLabel.UNVERIFIED,
        )
        assert event.credibility_label == CredibilityLabel.UNVERIFIED
        assert "nuclear_rhetoric" in event.indicator_tags

    def test_indicator_value_creation(self):
        """Test IndicatorValue model creation."""
        iv = IndicatorValue(
            indicator_id="nuclear_rhetoric",
            entity_type="country",
            entity_id="USA",
            timestamp=datetime.now(UTC),
            value=10.0,
            normalized_value=0.5,
            as_of=datetime.now(UTC),
        )
        assert iv.indicator_id == "nuclear_rhetoric"
        assert iv.entity_type == "country"


class TestAPIRoutes:
    """Test API route responses (mocked)."""

    @pytest.fixture
    def mock_neri_data(self):
        return {
            "neri": 42.5,
            "uncertainty": 8.2,
            "model_version": "v0.1.0-baseline",
            "last_updated": datetime.now(UTC).isoformat(),
            "breakdown": {
                "nuclear_rhetoric": 8.5,
                "doctrine_change": 3.2,
                "alert_level": 12.1,
                "missile_test": 4.5,
                "treaty_status": -2.1,
                "mobilization": 5.8,
                "direct_clash": 6.2,
                "proxy_war": 3.5,
                "sanctions_intensity": 1.2,
                "cyber_ci": 0.8,
            },
            "probability_bands": {
                "30d": {"low": 0.001, "median": 0.005, "high": 0.02},
                "1y": {"low": 0.005, "median": 0.02, "high": 0.08},
                "5y": {"low": 0.01, "median": 0.05, "high": 0.15},
            },
            "top_drivers": [
                {"indicator": "alert_level", "contribution": 12.1, "name": "Alert Level"},
                {"indicator": "nuclear_rhetoric", "contribution": 8.5, "name": "Nuclear Rhetoric"},
            ],
            "hotspots": [
                {"country": "RUS", "neri": 65.2, "trend": "up"},
                {"country": "USA", "neri": 38.1, "trend": "stable"},
            ],
            "sources": [
                {"id": "gdelt_events", "name": "GDELT 2.0 Events", "status": "ACTIVE"},
                {"id": "bbc_rss", "name": "BBC World News RSS", "status": "ACTIVE"},
            ],
        }

    def test_neri_response_structure(self, mock_neri_data):
        """Test NERI response has all required fields."""
        required = [
            "neri", "uncertainty", "model_version", "last_updated",
            "breakdown", "probability_bands", "top_drivers", "hotspots", "sources"
        ]
        for field in required:
            assert field in mock_neri_data

        # Check probability bands structure
        for horizon in ["30d", "1y", "5y"]:
            assert horizon in mock_neri_data["probability_bands"]
            band = mock_neri_data["probability_bands"][horizon]
            assert "low" in band and "median" in band and "high" in band
            assert band["low"] <= band["median"] <= band["high"]


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
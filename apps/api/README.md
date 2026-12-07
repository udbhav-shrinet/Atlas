# DEFCON ATLAS API - FastAPI Backend

## Development

```bash
# From repo root
make docker-up
# or locally:
cd apps/api
pip install -e .[dev,nlp,ml,gdrive]
uvicorn defcon_api.main:app --reload
```

## API Endpoints

- `GET /health` — Health check
- `GET /api/v1/indicators` — List all indicators with current values
- `GET /api/v1/indicators/{indicator_id}/timeseries` — Time series for an indicator
- `GET /api/v1/neri` — Current NERI value with breakdown
- `GET /api/v1/neri/history` — NERI historical values
- `GET /api/v1/neri/as-of/{date}` — NERI as of a specific date (Time Machine)
- `GET /api/v1/sources` — Source registry status
- `GET /api/v1/sources/{source_id}/freshness` — Freshness for a source
- `POST /api/v1/ingest/trigger` — Manually trigger ingestion

## Configuration

Environment variables (see `.env.example`):
- `DATABASE_URL` — SQLite database path
- `RAW_ZONE_DB` — Raw zone database path
- `GOOGLE_DRIVE_CREDENTIALS_PATH` — Service account JSON
- `GOOGLE_SHEETS_ID` — Target spreadsheet ID
- `FRED_API_KEY` — FRED API key
- `PREFECT_API_URL` — Prefect server URL
- `OLLAMA_BASE_URL` — Local LLM endpoint

## Testing

```bash
pytest -v
pytest --cov=defcon_api --cov-report=html
```
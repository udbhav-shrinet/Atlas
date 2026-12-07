# DEFCON ATLAS — Nuclear Escalation Risk Intelligence Platform

A calm, transparent, evidence-based dashboard that tracks, explains, and forecasts global nuclear-escalation and large-scale-conflict risk.

## Architecture

**Stack**: Next.js + TypeScript + Tailwind (frontend); FastAPI + Python (backend); SQLite + sqlite-vec (feature store); Google Sheets mirror (free tier); Prefect OSS (orchestration); Ollama (local LLMs).

## Repo Layout

```
apps/api/           FastAPI backend (src/, tests/, scripts/)
apps/web/           Next.js frontend (src/components/, src/app/)
packages/           Shared TS types / Python utilities
config/             ADRs, neri_weights.yaml, registry.yaml
sources/            Source registry
docker-compose.yml  Local dev stack
pnpm-workspace.yaml Monorepo config
```

## Quick Start

```bash
# Install dependencies
make install

# Start all services
make docker-up

# Or run locally
make dev             # starts API (8000) + Web (3000) + Prefect
make db-init         # initialize SQLite database
```

### Endpoints

- `GET /health` — service health
- `GET /health/ready` — readiness check
- `GET /api/v1/neri` — current NERI snapshot
- `GET /api/v1/indicators` — indicator values
- `GET /api/v1/sources` — source health
- `GET /api/v1/ticker` — recent events
- `GET /api/v1/time-machine?date=YYYY-MM-DD` — historical snapshot
- `GET /api/v1/history` — NERI history
- `GET /api/v1/calibration` — Brier score & reliability

## Testing

```bash
make test           # backend + frontend tests
make lint           # ruff + eslint
make typecheck      # mypy + tsc
```

## Key Decisions

- **Non-commercial mode**: sources with `commercial_use=false` allowed
- **Free-tier infra**: SQLite + Google Sheets (zero monthly cost)
- **Honesty**: every number has uncertainty intervals, model version, "Why?" panel
- **Safety**: no weapon design, targeting, or operational details; simulator is aggregate and educational

## Development Phases

- **Phase 0** (current): repo structure, tooling, API skeleton, UI shell
- **Phase 1**: ingestion pipeline + NERI compute
- **Phase 2**: time machine + calibration
- **Phase 3**: simulation + safety tests
- **Phase 4**: i18n + mobile
- **Phase 5**: public beta

## License

Non-commercial (default) — designed for future commercial switch.
# DEFCON ATLAS — Makefile
# Common development commands

.PHONY: help install dev build test lint typecheck clean docker-up docker-down docker-logs db-init ingest-daily backtest validate-sources docs

# Default target
help:
	@echo "DEFCON ATLAS — Development Commands"
	@echo ""
	@echo "Setup:"
	@echo "  make install        Install all dependencies (pnpm + pip)"
	@echo "  make docker-up      Start all services (API, Web, Prefect, Ollama)"
	@echo "  make docker-down    Stop all services"
	@echo "  make docker-logs    Follow docker logs"
	@echo ""
	@echo "Development:"
	@echo "  make dev            Start API + Web in development mode"
	@echo "  make build          Build all packages"
	@echo "  make test           Run all tests"
	@echo "  make lint           Lint all packages"
	@echo "  make typecheck      Type-check all packages"
	@echo ""
	@echo "Database:"
	@echo "  make db-init        Initialize SQLite databases"
	@echo "  make db-migrate     Run migrations"
	@echo ""
	@echo "Data Pipeline:"
	@echo "  make ingest-daily   Run daily ingestion (Prefect flow)"
	@echo "  make backtest       Run historical backtest on 3 windows"
	@echo "  make validate-sources  Validate Source Registry (CI gate)"
	@echo ""
	@echo "Documentation:"
	@echo "  make docs           Build documentation"
	@echo ""
	@echo "Cleanup:"
	@echo "  make clean          Remove build artifacts and node_modules"

install:
	pnpm install
	cd apps/api && pip install -e .[dev]
	cd packages/ingest && pip install -e .[dev]
	cd packages/indicators && pip install -e .[dev]
	cd packages/feature-store && pip install -e .[dev]

dev:
	pnpm dev

build:
	pnpm build

test:
	pnpm test

lint:
	pnpm lint

typecheck:
	pnpm typecheck

docker-up:
	docker-compose up -d
	@echo "Services starting..."
	@echo "  API:      http://localhost:8000"
	@echo "  Web:      http://localhost:3000"
	@echo "  Prefect:  http://localhost:4200"
	@echo "  Ollama:   http://localhost:11434"

docker-down:
	docker-compose down

docker-logs:
	docker-compose logs -f

db-init:
	pnpm db:init

db-migrate:
	pnpm db:migrate

ingest-daily:
	pnpm ingest:daily

backtest:
	pnpm backtest

validate-sources:
	pnpm validate-sources

docs:
	pnpm docs:build

clean:
	rm -rf apps/api/.pytest_cache apps/api/__pycache__ apps/api/build apps/api/dist
	rm -rf apps/web/.next apps/web/node_modules apps/web/dist
	rm -rf packages/*/__pycache__ packages/*/.pytest_cache packages/*/build packages/*/dist packages/*/node_modules
	rm -rf node_modules .turbo dist build
	find . -type d -name "__pycache__" -exec rm -rf {} + 2>/dev/null || true
	find . -type d -name ".pytest_cache" -exec rm -rf {} + 2>/dev/null || true
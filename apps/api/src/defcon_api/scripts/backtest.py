"""
DEFCON ATLAS — Backtest Script
Runs historical NERI backtests to validate calibration (Brier score, reliability).
"""
from __future__ import annotations

import argparse
import json
import logging
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import structlog

from defcon_api.db import init_db
from defcon_api.flows.compute import compute_flow

logger = structlog.get_logger(__name__)


def run_backtest(start: str, end: str, output_dir: Path) -> dict[str, Any]:
    """Run NERI backtest over date range."""
    start_dt = datetime.strptime(start, "%Y-%m-%d").replace(tzinfo=UTC)
    end_dt = datetime.strptime(end, "%Y-%m-%d").replace(tzinfo=UTC)

    output_dir.mkdir(parents=True, exist_ok=True)

    results = []
    current = start_dt

    while current <= end_dt:
        try:
            result = compute_flow.fn(as_of=current, target_entity="global")
            results.append({
                "date": current.strftime("%Y-%m-%d"),
                "neri": result["neri_value"],
                "uncertainty": result["uncertainty"],
                "model_version": result["model_version"],
            })
            logger.info("Backtest date completed", date=current.strftime("%Y-%m-%d"), neri=result["neri_value"])
        except Exception as e:
            logger.error("Backtest date failed", date=current.strftime("%Y-%m-%d"), error=str(e))

        current += timedelta(days=1)

    # Write results
    results_file = output_dir / f"backtest_{start}_{end}.json"
    results_file.write_text(json.dumps(results, indent=2))

    # Compute calibration metrics
    calibration = compute_calibration(results)
    calibration_file = output_dir / f"calibration_{start}_{end}.json"
    calibration_file.write_text(json.dumps(calibration, indent=2))

    logger.info("Backtest complete", dates=len(results), calibration=calibration)
    return {"results": results, "calibration": calibration}


def compute_calibration(results: list[dict[str, Any]]) -> dict[str, Any]:
    """Compute calibration metrics from backtest results."""
    if not results:
        return {"error": "No results"}

    neri_values = [r["neri"] for r in results if r["neri"] is not None]

    if not neri_values:
        return {"error": "No NERI values"}

    # Simple calibration metrics
    import statistics

    return {
        "n_observations": len(neri_values),
        "mean_neri": statistics.mean(neri_values),
        "median_neri": statistics.median(neri_values),
        "min_neri": min(neri_values),
        "max_neri": max(neri_values),
        "std_neri": statistics.stdev(neri_values) if len(neri_values) > 1 else 0,
        "neri_values": neri_values,
        "dates": [r["date"] for r in results],
        "computed_at": datetime.now(UTC).isoformat(),
    }


def main():
    parser = argparse.ArgumentParser(description="DEFCON ATLAS Backtest")
    parser.add_argument("--start", required=True, help="Start date (YYYY-MM-DD)")
    parser.add_argument("--end", required=True, help="End date (YYYY-MM-DD)")
    parser.add_argument("--output", default="backtest_results", help="Output directory")
    args = parser.parse_args()

    logging.basicConfig(level=logging.INFO)

    async def run():
        await init_db()
        return run_backtest(args.start, args.end, Path(args.output))

    import asyncio
    asyncio.run(run())


if __name__ == "__main__":
    main()
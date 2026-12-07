"""
DEFCON ATLAS — Calibration Check
Checks NERI calibration using Brier score and reliability plots.
"""
from __future__ import annotations

import argparse
import json
import logging
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import structlog
from sqlalchemy import select

from defcon_api.db import get_session, init_db
from defcon_api.models import NeriSnapshot

logger = structlog.get_logger(__name__)


def brier_score(probabilities: list[float], outcomes: list[int]) -> float:
    """Compute Brier score: mean squared error of probability predictions."""
    if len(probabilities) != len(outcomes):
        raise ValueError("probabilities and outcomes must have same length")
    if not probabilities:
        return float("nan")

    return sum((p - o) ** 2 for p, o in zip(probabilities, outcomes)) / len(probabilities)


def reliability_bins(probabilities: list[float], outcomes: list[int], n_bins: int = 10) -> list[dict]:
    """Compute reliability bins for calibration plot."""
    bins = []
    bin_edges = [i / n_bins for i in range(n_bins + 1)]

    for i in range(n_bins):
        lower = bin_edges[i]
        upper = bin_edges[i + 1]

        bin_probs = []
        bin_outcomes = []
        for p, o in zip(probabilities, outcomes):
            if lower <= p < upper or (i == n_bins - 1 and p <= upper):
                bin_probs.append(p)
                bin_outcomes.append(o)

        if bin_probs:
            bins.append({
                "bin": i,
                "lower": lower,
                "upper": upper,
                "mean_forecast": sum(bin_probs) / len(bin_probs),
                "observed_frequency": sum(bin_outcomes) / len(bin_outcomes),
                "n_samples": len(bin_probs),
            })

    return bins


def compute_calibration(check_date: str | None = None, horizon_days: int = 30) -> dict[str, Any]:
    """Compute calibration metrics for NERI probability forecasts."""
    async def _compute():
        await init_db()

        if check_date:
            check_dt = datetime.strptime(check_date, "%Y-%m-%d").replace(tzinfo=UTC)
        else:
            check_dt = datetime.now(UTC) - timedelta(days=horizon_days)

        # Get NERI snapshots from before check_date
        async with get_session() as session:
            stmt = select(NeriSnapshot).where(
                NeriSnapshot.timestamp < check_dt
            ).order_by(NeriSnapshot.timestamp.desc()).limit(30)
            result = await session.execute(stmt)
            snapshots = result.scalars().all()

        if not snapshots:
            return {"error": "No snapshots found"}

        # Extract probability forecasts (using probability bands median as proxy)
        forecasts = []
        dates = []
        for snap in snapshots:
            if snap.probability_bands:
                # Use 30-day median probability as forecast
                prob_30d = snap.probability_bands.get("30d", {}).get("median")
                if prob_30d is not None:
                    forecasts.append(prob_30d)
                    dates.append(snap.timestamp.strftime("%Y-%m-%d"))

        if not forecasts:
            return {"error": "No probability forecasts found"}

        # For backtesting, we need actual outcomes. Since this is a rare-event
        # problem, we use proxy outcomes based on whether escalation occurred
        # (NERI > threshold). This is a placeholder — real calibration needs
        # ground truth events.
        outcomes = [1 if s.neri_value > 50 else 0 for s in snapshots if s.probability_bands and s.probability_bands.get("30d", {}).get("median") is not None]

        brier = brier_score(forecasts, outcomes)
        reliability = reliability_bins(forecasts, outcomes)

        return {
            "check_date": check_dt.strftime("%Y-%m-%d"),
            "horizon_days": horizon_days,
            "n_forecasts": len(forecasts),
            "brier_score": brier,
            "reliability_bins": reliability,
            "computed_at": datetime.now(UTC).isoformat(),
        }

    import asyncio
    return asyncio.run(_compute())


def main():
    parser = argparse.ArgumentParser(description="DEFCON ATLAS Calibration Check")
    parser.add_argument("--date", help="Check date (YYYY-MM-DD)")
    parser.add_argument("--horizon", type=int, default=30, help="Horizon in days")
    parser.add_argument("--output", default="calibration_results.json", help="Output file")
    args = parser.parse_args()

    logging.basicConfig(level=logging.INFO)

    result = compute_calibration(args.date, args.horizon)

    output_path = Path(args.output)
    output_path.write_text(json.dumps(result, indent=2))

    if "error" in result:
        logger.error("Calibration check failed", error=result["error"])
    else:
        logger.info("Calibration check complete",
                    brier_score=result["brier_score"],
                    n_forecasts=result["n_forecasts"])

    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
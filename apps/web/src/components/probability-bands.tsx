'use client';

import type { ProbabilityBands as ProbabilityBandsData } from '@/lib/api-client';

interface ProbabilityBandsProps {
  bands?: ProbabilityBandsData;
  className?: string;
}

export function ProbabilityBands({ bands, className = '' }: ProbabilityBandsProps) {
  if (!bands) {
    return (
      <div className={`terminal-panel ${className}`}>
        <div className="p-4 text-center text-terminal-fg-muted font-mono text-sm">
          No probability data
        </div>
      </div>
    );
  }

  const horizons = [
    { key: '30d' as const, label: '30 DAYS', description: 'Short-term crisis escalation' },
    { key: '1y' as const, label: '1 YEAR', description: 'Annual nuclear use probability' },
    { key: '5y' as const, label: '5 YEARS', description: 'Medium-term strategic risk' },
  ] as const;

  return (
    <div className={`terminal-panel flex flex-col ${className}`}>
      <div className="px-4 py-3 border-b border-terminal-border">
        <span className="font-mono text-xs text-terminal-fg-muted uppercase tracking-wider">
          PROBABILITY BANDS
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {horizons.map(({ key, label, description }) => (
          <ProbabilityBandCard
            key={key}
            label={label}
            description={description}
            band={bands[key]}
          />
        ))}

        {/* Calibration Note */}
        <div className="terminal-panel p-3 border-terminal-warning/30 pt-4">
          <div className="font-mono text-[0.6rem] text-terminal-warning mb-2">CALIBRATION STATUS</div>
          <div className="font-mono text-[0.55rem] text-terminal-fg-muted space-y-1">
            <div>Brier Score: <span className="text-terminal-accent">—</span> (collecting)</div>
            <div>Reliability: <span className="text-terminal-accent">—</span> (insufficient data)</div>
            <div>Last Calibration: <span className="text-terminal-accent">Never</span></div>
          </div>
          <button className="terminal-btn mt-2 text-[0.6rem] px-2 py-1">
            VIEW CALIBRATION PAGE
          </button>
        </div>
      </div>

      <div className="px-4 py-3 border-t border-terminal-border text-[0.55rem] text-terminal-fg-muted text-center">
        Calibrated probabilities by horizon and target tier (T1/T2/T3).<br />
        Wide bands reflect rare-event uncertainty and model limitations.
      </div>
    </div>
  );
}

interface ProbabilityBandCardProps {
  label: string;
  description: string;
  band: { low: number; median: number; high: number };
}

function ProbabilityBandCard({ label, description, band }: ProbabilityBandCardProps) {
  const formatPct = (p: number) => p.toLocaleString(undefined, { style: 'percent', minimumFractionDigits: 2 });
  const medianPct = band.median * 100;

  // Color based on median probability
  const getColor = (p: number) => {
    if (p < 1) return 'text-terminal-success';
    if (p < 5) return 'text-terminal-warning';
    if (p < 15) return 'text-terminal-accent';
    return 'text-terminal-danger';
  };

  const colorClass = getColor(medianPct);

  return (
    <div className="terminal-panel p-3">
      <div className="flex items-start justify-between gap-3 mb-2">
        <div>
          <div className="font-mono text-xs text-terminal-fg-muted uppercase tracking-wider">{label}</div>
          <div className="font-mono text-[0.6rem] text-terminal-fg-muted mt-0.5">{description}</div>
        </div>
        <div className={`font-mono text-lg ${colorClass} tabular-nums shrink-0`}>
          {formatPct(band.median)}
        </div>
      </div>

      {/* Visual band */}
      <div className="h-2 bg-terminal-border rounded-none overflow-hidden relative">
        <div
          className="absolute top-0 bottom-0 bg-terminal-accent/20"
          style={{ left: `${band.low * 100}%`, right: `${(1 - band.high) * 100}%` }}
        />
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-terminal-accent"
          style={{ left: `${band.median * 100}%` }}
        />
      </div>

      <div className="flex justify-between font-mono text-[0.55rem] text-terminal-fg-muted mt-1">
        <span>Low: {formatPct(band.low)}</span>
        <span>Median: {formatPct(band.median)}</span>
        <span>High: {formatPct(band.high)}</span>
      </div>
    </div>
  );
}
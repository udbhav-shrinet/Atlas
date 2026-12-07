'use client';

import { IndicatorBreakdown } from '@/lib/api-client';

interface TopDriversProps {
  breakdown: Record<string, IndicatorBreakdown | number>;
  className?: string;
}

// Human-readable names for indicators
const INDICATOR_NAMES: Record<string, string> = {
  nuclear_rhetoric: 'Nuclear Rhetoric',
  doctrine_change: 'Doctrine Change',
  alert_level: 'Alert Level',
  missile_test: 'Missile Tests',
  treaty_status: 'Treaty Status',
  mobilization: 'Mobilization',
  direct_clash: 'Direct Clashes',
  proxy_war: 'Proxy War',
  sanctions_intensity: 'Sanctions',
  cyber_ci: 'Cyber Critical Infra',
};

const INDICATOR_UNITS: Record<string, string> = {
  nuclear_rhetoric: 'z-score',
  doctrine_change: 'binary',
  alert_level: 'level 1–5',
  missile_test: 'count',
  treaty_status: 'index',
  mobilization: 'index',
  direct_clash: 'binary',
  proxy_war: 'index',
  sanctions_intensity: 'index',
  cyber_ci: 'count',
};

export function TopDrivers({ breakdown, className = '' }: TopDriversProps) {
  const normalizedEntries = Object.entries(breakdown || {}).map(([id, v]: [string, any]) => {
    if (typeof v === 'number') {
      return {
        id,
        value: v,
        weight: 0.1,
        contribution: v,
        trend: (v >= 0 ? 'up' : 'down') as 'up' | 'down' | 'stable',
      };
    }
    return {
      id,
      value: v?.value ?? v?.raw_value ?? v?.contribution ?? 0,
      weight: v?.weight ?? 0.1,
      contribution: v?.contribution ?? 0,
      trend: v?.trend ?? 'stable',
    };
  });

  // Sort by contribution descending
  const sortedDrivers = normalizedEntries
    .filter((d) => d.contribution > 0)
    .sort((a, b) => b.contribution - a.contribution)
    .slice(0, 8);

  const totalContribution = sortedDrivers.reduce((sum, d) => sum + d.contribution, 0);

  return (
    <div className={`terminal-panel flex flex-col ${className}`}>
      <div className="px-4 py-3 border-b border-terminal-border">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs text-terminal-fg-muted uppercase tracking-wider">
            TOP DRIVERS
          </span>
          <span className="font-mono text-xs text-terminal-accent">
            {totalContribution.toFixed(1)} / 100
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {sortedDrivers.length === 0 ? (
          <div className="text-center text-terminal-fg-muted font-mono text-sm py-8">
            No driver data available
          </div>
        ) : (
          sortedDrivers.map((driver, index) => (
            <DriverRow
              key={driver.id}
              rank={index + 1}
              name={INDICATOR_NAMES[driver.id] ?? driver.id}
              unit={INDICATOR_UNITS[driver.id] ?? ''}
              value={driver.value}
              weight={driver.weight}
              contribution={driver.contribution}
              trend={driver.trend}
            />
          ))
        )}
      </div>

      <div className="px-4 py-3 border-t border-terminal-border text-[0.6rem] text-terminal-fg-muted text-center">
        Click driver for &quot;Why?&quot; panel (TODO)
      </div>
    </div>
  );
}

interface DriverRowProps {
  rank: number;
  name: string;
  unit: string;
  value: number;
  weight: number;
  contribution: number;
  trend?: 'up' | 'down' | 'stable';
}

function DriverRow({ rank, name, unit, value, weight, contribution, trend }: DriverRowProps) {
  const trendIcon = trend === 'up' ? '▲' : trend === 'down' ? '▼' : '●';
  const trendColor = trend === 'up' ? 'text-terminal-danger' : trend === 'down' ? 'text-terminal-success' : 'text-terminal-accent';

  return (
    <div className="terminal-panel p-3 hover:border-terminal-accent/50 transition-colors group">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-mono text-terminal-accent/50 text-lg shrink-0 w-6 text-right">
            {rank.toString().padStart(2, '0')}
          </span>
          <div className="min-w-0">
            <div className="font-mono text-sm truncate">{name}</div>
            <div className="font-mono text-[0.6rem] text-terminal-fg-muted">
              Value: {value.toFixed(1)} {unit} • Weight: {(weight * 100).toFixed(0)}%
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <div className="font-mono text-lg text-terminal-accent tabular-nums">
              +{contribution.toFixed(1)}
            </div>
            <div className="font-mono text-[0.6rem] text-terminal-fg-muted">
              contribution
            </div>
          </div>
          <span className={`font-mono text-sm ${trendColor} shrink-0`} aria-label={trend ?? 'stable'}>
            {trendIcon}
          </span>
        </div>
      </div>

      {/* Contribution bar */}
      <div className="mt-2 h-1.5 bg-terminal-border rounded-none overflow-hidden">
        <div
          className="h-full bg-terminal-accent/60 transition-all duration-300"
          style={{ width: `${Math.min(contribution / 15, 1) * 100}%` }}
        />
      </div>
    </div>
  );
}
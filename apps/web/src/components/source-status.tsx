'use client';

import { SourceStatusItem } from '@/lib/api-client';

interface SourceStatusProps {
  sources: SourceStatusItem[];
  className?: string;
}

const TIER_COLORS = {
  P0: 'text-terminal-accent',
  P1: 'text-terminal-secondary',
  P2: 'text-terminal-fg-muted',
};

const STATUS_CONFIG = {
  ACTIVE: { label: 'ACTIVE', color: 'text-terminal-success', dot: 'bg-terminal-success' },
  DEGRADED: { label: 'DEGRADED', color: 'text-terminal-warning', dot: 'bg-terminal-warning' },
  STALE: { label: 'STALE', color: 'text-terminal-accent', dot: 'bg-terminal-accent' },
  BLOCKED: { label: 'BLOCKED', color: 'text-terminal-danger', dot: 'bg-terminal-danger' },
};

export function SourceStatus({ sources, className = '' }: SourceStatusProps) {
  const activeCount = sources.filter((s) => s.status === 'ACTIVE').length;
  const staleCount = sources.filter((s) => !s.within_sla).length;

  return (
    <div className={`terminal-panel flex flex-col ${className}`}>
      <div className="px-4 py-3 border-b border-terminal-border">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs text-terminal-fg-muted uppercase tracking-wider">
            SOURCE HEALTH
          </span>
          <div className="flex items-center gap-3 font-mono text-xs">
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-terminal-success" />
              <span className="text-terminal-success">{activeCount}</span>
            </span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-terminal-warning" />
              <span className="text-terminal-warning">{staleCount}</span>
            </span>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {sources.map((source) => (
          <SourceRow key={source.id} source={source} />
        ))}

        {sources.length === 0 && (
          <div className="text-center text-terminal-fg-muted font-mono text-sm py-8">
            No sources configured
          </div>
        )}
      </div>

      <div className="px-4 py-3 border-t border-terminal-border">
        <button className="w-full terminal-btn text-[0.6rem] px-2 py-1">
          VIEW FULL SOURCE REGISTRY
        </button>
      </div>
    </div>
  );
}

interface SourceRowProps {
  source: SourceStatusItem;
}

function SourceRow({ source }: SourceRowProps) {
  const status = STATUS_CONFIG[source.status as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.ACTIVE;
  const tierColor = TIER_COLORS[source.tier as keyof typeof TIER_COLORS] || TIER_COLORS.P0;
  const freshnessColor = source.within_sla ? 'text-terminal-success' : 'text-terminal-warning';

  return (
    <div className="terminal-panel p-2 hover:border-terminal-accent/50 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className={`w-1.5 h-1.5 rounded-full ${status.dot} animate-pulse-slow`} />
            <span className={`font-mono text-sm ${tierColor}`}>{source.name}</span>
            <span className={`terminal-badge terminal-badge-amber text-[0.5rem] ${tierColor} border-terminal-accent/50`}>
              {source.tier}
            </span>
          </div>
          <div className="font-mono text-[0.55rem] text-terminal-fg-muted mt-0.5 ml-5">
            {source.category} • {source.freshness_hours.toFixed(1)}h old (SLA: {source.sla_hours}h)
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className={`font-mono text-[0.6rem] ${status.color}`}>{status.label}</div>
          <div className={`font-mono text-[0.55rem] ${freshnessColor}`}>
            {source.within_sla ? '✓ Within SLA' : '✗ STALE'}
          </div>
        </div>
      </div>
    </div>
  );
}
'use client';

import { useNeriData } from '@/lib/api-client';

interface HeaderProps {
  neriValue?: number;
  neriUncertainty?: number;
}

export function Header({ neriValue, neriUncertainty }: HeaderProps) {
  const { refresh } = useNeriData();
  const now = new Date();

  return (
    <header className="terminal-panel border-b border-terminal-border px-4 py-3 flex-shrink-0">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        {/* Title */}
        <div className="flex items-center gap-3">
          <span className="font-mono text-xl text-terminal-accent tracking-tight">
            DEFCON ATLAS
          </span>
          <span className="terminal-badge terminal-badge-amber text-[0.55rem]">
            PHASE 0 — MVP
          </span>
          <span className="terminal-badge terminal-badge-cyan text-[0.55rem]">
            NON-COMMERCIAL
          </span>
        </div>

        {/* NERI Summary */}
        <div className="flex items-center gap-6 font-mono">
          <div className="text-right">
            <div className="text-[0.6rem] text-terminal-fg-muted uppercase tracking-wider">
              CURRENT NERI
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-medium text-terminal-accent tabular-nums">
                {neriValue?.toFixed(1) ?? '—'}
              </span>
              <span className="text-terminal-fg-muted">/100</span>
            </div>
          </div>

          <div className="text-right border-l border-terminal-border pl-4">
            <div className="text-[0.6rem] text-terminal-fg-muted uppercase tracking-wider">
              UNCERTAINTY
            </div>
            <div className="text-lg text-terminal-warning tabular-nums">
              ±{neriUncertainty?.toFixed(1) ?? '—'}
            </div>
          </div>

          <div className="text-right border-l border-terminal-border pl-4">
            <div className="text-[0.6rem] text-terminal-fg-muted uppercase tracking-wider">
              MODEL
            </div>
            <div className="text-sm text-terminal-fg">v0.1.0-baseline</div>
          </div>
        </div>

        {/* Timestamp & Refresh */}
        <div className="flex items-center gap-4 ml-auto">
          <div className="text-right hidden sm:block">
            <div className="font-mono text-[0.6rem] text-terminal-fg-muted uppercase tracking-wider">
              LAST UPDATE
            </div>
            <div className="font-mono text-sm text-terminal-fg" id="last-update-time">
              {now.toLocaleTimeString()}
            </div>
          </div>

          <button
            onClick={() => refresh()}
            className="terminal-btn px-3 py-1.5 gap-1"
            aria-label="Refresh data"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M23 4v6h-6" />
              <path d="M1 20v-6h6" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            <span className="font-mono text-xs">REFRESH</span>
          </button>
        </div>
      </div>

      {/* Disclaimer Banner */}
      <div className="mt-3 px-2 py-2 bg-terminal-danger/10 border border-terminal-danger/30 rounded-none">
        <p className="font-mono text-[0.6rem] text-terminal-danger text-center">
          ⚠ ANALYTICAL ESTIMATE — NOT AN OFFICIAL WARNING SYSTEM. For official alerts, consult national civil-defense channels.
        </p>
      </div>
    </header>
  );
}
'use client';

import { useEffect, useRef, useState } from 'react';

interface TickerItem {
  id: string;
  timestamp: string;
  source: string;
  headline: string;
  url: string;
  indicator_tags: string[];
  severity: 'low' | 'medium' | 'high' | 'critical';
}

interface TickerProps {
  items: TickerItem[];
  className?: string;
}

const SEVERITY_COLORS = {
  low: 'text-terminal-success',
  medium: 'text-terminal-warning',
  high: 'text-terminal-accent',
  critical: 'text-terminal-danger animate-blink',
};

const SEVERITY_DOTS = {
  low: 'bg-terminal-success',
  medium: 'bg-terminal-warning',
  high: 'bg-terminal-accent',
  critical: 'bg-terminal-danger animate-blink',
};

export function Ticker({ items, className = '' }: TickerProps) {
  const [paused, setPaused] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Duplicate items for seamless loop
  const displayItems = [...items, ...items];

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let animationId: number;
    let lastTime = 0;
    const speed = 30; // pixels per second

    function animate(time: number) {
      if (paused) {
        animationId = requestAnimationFrame(animate);
        return;
      }

      const delta = (time - lastTime) / 1000;
      lastTime = time;

      if (container) {
        container.scrollLeft += speed * delta;

        // Reset when we've scrolled through one full set
        if (container.scrollLeft >= container.scrollWidth / 2) {
          container.scrollLeft = 0;
        }
      }

      animationId = requestAnimationFrame(animate);
    }

    animationId = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(animationId);
  }, [paused, items.length]);

  const handleMouseEnter = () => setPaused(true);
  const handleMouseLeave = () => setPaused(false);

  if (items.length === 0) {
    return (
      <div className={`terminal-panel py-4 ${className}`}>
        <div className="flex items-center justify-center gap-2 text-terminal-fg-muted font-mono text-sm">
          <span className="animate-blink">_</span>
          <span>NO INTELLIGENCE ITEMS</span>
          <span className="animate-blink">_</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`terminal-panel overflow-hidden ${className}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      role="region"
      aria-label="Intelligence ticker"
      aria-live="polite"
    >
      <div className="flex items-center justify-between px-3 py-2 border-b border-terminal-border">
        <span className="font-mono text-xs text-terminal-fg-muted uppercase tracking-wider">
          LIVE INTELLIGENCE FEED
        </span>
        <div className="flex items-center gap-2">
          <span
            className={`w-1.5 h-1.5 rounded-full ${paused ? 'bg-terminal-fg-muted' : 'bg-terminal-success animate-pulse-slow'}`}
            aria-hidden="true"
          />
          <span className="font-mono text-xs text-terminal-fg-muted">
            {paused ? 'PAUSED' : 'LIVE'}
          </span>
        </div>
      </div>
      <div
        ref={containerRef}
        className="ticker-container px-3 py-2"
        style={{ whiteSpace: 'nowrap' }}
      >
        <div className="ticker-content flex items-center gap-8" role="list">
          {displayItems.map((item, index) => (
            <div
              key={`${item.id}-${item.timestamp}-${index}`}
              className="flex items-center gap-3 whitespace-nowrap shrink-0"
              role="listitem"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${SEVERITY_DOTS[item.severity]}`}
                aria-hidden="true"
              />
              <time className="font-mono text-[0.65rem] text-terminal-fg-muted shrink-0" dateTime={item.timestamp}>
                {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </time>
              <span className="font-mono text-[0.65rem] text-terminal-accent/70 shrink-0">[{item.source}]</span>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`font-mono text-sm hover:text-terminal-accent transition-colors ${SEVERITY_COLORS[item.severity]}`}
              >
                {item.headline}
              </a>
              <span className="flex items-center gap-1 shrink-0">
                {item.indicator_tags.map((tag) => (
                  <span
                    key={tag}
                    className="terminal-badge terminal-badge-cyan text-[0.55rem]"
                  >
                    {tag}
                  </span>
                ))}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
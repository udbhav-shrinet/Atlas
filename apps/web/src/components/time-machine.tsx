'use client';

import { useState } from 'react';

interface TimeMachineProps {
  className?: string;
  onDateSelect: (date: string) => void;
}

export function TimeMachine({ className = '', onDateSelect }: TimeMachineProps) {
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [quickDates] = useState<Array<{ label: string; date: string }>>([
    { label: 'Cuban Missile Crisis', date: '1962-10-27' },
    { label: 'Able Archer 83', date: '1983-11-09' },
    { label: 'Kargil Conflict', date: '1999-06-15' },
    { label: 'Berlin Crisis', date: '1961-08-13' },
    { label: 'Sino-Soviet Border', date: '1969-03-02' },
    { label: 'India-Pakistan 2019', date: '2019-02-27' },
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedDate) {
      onDateSelect(selectedDate);
    }
  };

  return (
    <div className={`terminal-panel flex flex-col ${className}`}>
      <div className="px-4 py-3 border-b border-terminal-border">
        <span className="font-mono text-xs text-terminal-fg-muted uppercase tracking-wider">
          TIME MACHINE
        </span>
      </div>

      <div className="flex-1 flex flex-col p-4 space-y-6 overflow-y-auto">
        {/* Date Selector */}
        <div className="space-y-3">
          <label className="block">
            <span className="font-mono text-xs text-terminal-fg-muted block mb-1">SELECT DATE</span>
            <form onSubmit={handleSubmit} className="flex gap-2">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="terminal-input flex-1 font-mono"
                max={new Date().toISOString().split('T')[0]}
                min="1945-01-01"
                aria-label="Select historical date"
              />
              <button
                type="submit"
                className="terminal-btn-primary whitespace-nowrap"
                disabled={!selectedDate}
              >
                LOAD SNAPSHOT
              </button>
            </form>
          </label>
        </div>

        {/* Quick Access Dates */}
        <div className="space-y-3">
          <span className="font-mono text-xs text-terminal-fg-muted block">HISTORICAL CRISIS SNAPSHOTS</span>
          <div className="grid grid-cols-2 gap-2">
            {quickDates.map((item) => (
              <button
                key={item.date}
                onClick={() => {
                  setSelectedDate(item.date);
                  onDateSelect(item.date);
                }}
                className="terminal-panel p-3 text-left hover:border-terminal-accent transition-colors group"
              >
                <div className="font-mono text-sm text-terminal-fg group-hover:text-terminal-accent transition-colors">
                  {item.label}
                </div>
                <div className="font-mono text-[0.6rem] text-terminal-fg-muted mt-1">
                  {new Date(item.date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Info Panel */}
        <div className="terminal-panel p-3 border-terminal-accent/30">
          <div className="font-mono text-xs text-terminal-accent mb-2">HOW IT WORKS</div>
          <ul className="font-mono text-[0.65rem] text-terminal-fg-muted space-y-1">
            <li>• Select any date from 1945 onward</li>
            <li>• View NERI computed using ONLY data available as of that date</li>
            <li>• No hindsight leakage — true as-of reconstruction</li>
            <li>• Compare with actual historical outcomes</li>
          </ul>
        </div>

        {/* Disclaimer */}
        <div className="text-[0.55rem] text-terminal-fg-muted text-center pt-4 border-t border-terminal-border">
          Time Machine uses as-of snapshots from the feature store.<br />
          Data availability varies by source and era.
        </div>
      </div>
    </div>
  );
}
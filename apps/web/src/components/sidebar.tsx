'use client';

export type ActivePanelType = 'drivers' | 'history' | 'time-machine' | 'simulator' | 'tripwires' | 'survival' | 'methodology';

interface SidebarProps {
  activePanel: ActivePanelType;
  onPanelChange: (panel: ActivePanelType) => void;
}

const PANELS = [
  { id: 'drivers' as const, label: 'TOP DRIVERS', icon: '▼' },
  { id: 'history' as const, label: 'HISTORY', icon: '▲' },
  { id: 'time-machine' as const, label: 'TIME MACHINE', icon: '◀' },
  { id: 'simulator' as const, label: 'SIMULATOR', icon: '⚡' },
  { id: 'tripwires' as const, label: 'TRIPWIRES', icon: '◉' },
  { id: 'survival' as const, label: 'SURVIVAL GUIDE', icon: '✚' },
  { id: 'methodology' as const, label: 'METHODOLOGY', icon: '§' },
] as const;

export function Sidebar({ activePanel, onPanelChange }: SidebarProps) {
  return (
    <aside className="terminal-panel border-r border-terminal-border w-56 flex-shrink-0 flex flex-col hidden lg:flex">
      <div className="p-4 border-b border-terminal-border">
        <span className="font-mono text-xs text-terminal-fg-muted uppercase tracking-wider">
          PANELS
        </span>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {PANELS.map((panel) => (
          <button
            key={panel.id}
            onClick={() => onPanelChange(panel.id)}
            className={`w-full text-left px-3 py-2 font-mono text-sm transition-colors rounded-none ${
              activePanel === panel.id
                ? 'bg-terminal-accent/15 border border-terminal-accent text-terminal-accent'
                : 'text-terminal-fg-muted hover:text-terminal-fg hover:bg-terminal-bg'
            }`}
            aria-current={activePanel === panel.id ? 'page' : undefined}
          >
            <span className="flex items-center justify-between">
              <span>{panel.label}</span>
              <span className="text-terminal-fg-muted">{panel.icon}</span>
            </span>
          </button>
        ))}
      </nav>

      <div className="p-3 border-t border-terminal-border space-y-3">
        <div className="font-mono text-[0.6rem] text-terminal-fg-muted uppercase tracking-wider">
          VIEW MODES
        </div>
        <div className="space-y-1">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" className="w-3 h-3 accent-terminal-accent border-terminal-border bg-terminal-bg" />
            <span className="font-mono text-[0.65rem] text-terminal-fg">Calm Mode</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" className="w-3 h-3 accent-terminal-accent border-terminal-border bg-terminal-bg" />
            <span className="font-mono text-[0.65rem] text-terminal-fg">Reduced Motion</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" className="w-3 h-3 accent-terminal-accent border-terminal-border bg-terminal-bg" />
            <span className="font-mono text-[0.65rem] text-terminal-fg">High Contrast</span>
          </label>
        </div>

        <div className="pt-3 border-t border-terminal-border">
          <div className="font-mono text-[0.6rem] text-terminal-fg-muted uppercase tracking-wider mb-2">
            QUICK ACTIONS
          </div>
          <div className="space-y-1">
            <button className="w-full text-left px-3 py-1.5 font-mono text-[0.65rem] text-terminal-fg-muted hover:text-terminal-accent transition-colors">
              Export CSV
            </button>
            <button className="w-full text-left px-3 py-1.5 font-mono text-[0.65rem] text-terminal-fg-muted hover:text-terminal-accent transition-colors">
              View Model Card
            </button>
            <button className="w-full text-left px-3 py-1.5 font-mono text-[0.65rem] text-terminal-fg-muted hover:text-terminal-accent transition-colors">
              Source Health
            </button>
            <button className="w-full text-left px-3 py-1.5 font-mono text-[0.65rem] text-terminal-fg-muted hover:text-terminal-accent transition-colors">
              Methodology
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
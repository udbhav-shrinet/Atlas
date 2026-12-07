'use client';

export interface TripwireEvent {
  id: string;
  name: string;
  category: 'seismic_test' | 'doctrine' | 'treaty' | 'facility_attack' | 'alert_posture' | 'hotline';
  status: 'nominal' | 'elevated' | 'triggered';
  lastChecked: string;
  source: string;
  details: string;
}

const TRIPWIRES: TripwireEvent[] = [
  {
    id: 'tw-1',
    name: 'Nuclear Test Seismic Signatures',
    category: 'seismic_test',
    status: 'nominal',
    lastChecked: '12m ago',
    source: 'USGS Earthquake API / CTBTO Public Registry',
    details: 'Zero explosive seismic anomalies exceeding mb 4.5 detected in historical nuclear testing grounds.',
  },
  {
    id: 'tw-2',
    name: 'Zaporizhzhia & Civil Nuclear Facility Attacks',
    category: 'facility_attack',
    status: 'elevated',
    lastChecked: '4m ago',
    source: 'IAEA Emergency & Incident Centre (IEC)',
    details: 'External grid lines operational under heightened vigilance; IAEA safeguards mission continuously stationed on-site.',
  },
  {
    id: 'tw-3',
    name: 'Strategic Nuclear Force Alert Posture',
    category: 'alert_posture',
    status: 'nominal',
    lastChecked: '25m ago',
    source: 'FAS Nuclear Posture / Official Ministry Statements',
    details: 'Strategic triad forces at baseline peacetime deployment; no unnotified mobile SSBN surge detected.',
  },
  {
    id: 'tw-4',
    name: 'Treaty Withdrawal & New START Compliance',
    category: 'treaty',
    status: 'elevated',
    lastChecked: '1h ago',
    source: 'UN Treaty Collection / US State Dept Compliance',
    details: 'New START inspection notifications suspended; warhead ceiling adherence maintained as mutual tacit posture.',
  },
  {
    id: 'tw-5',
    name: 'Direct Bilateral Crisis Hotlines',
    category: 'hotline',
    status: 'nominal',
    lastChecked: '18m ago',
    source: 'Diplomatic Cable Feeds / State Dept & Kremlin Comms',
    details: 'Washington-Moscow and New Delhi-Islamabad direct communications links tested and operational.',
  },
];

export function Tripwires() {
  return (
    <div className="terminal-panel flex flex-col h-full overflow-hidden" role="region" aria-label="Tripwire Monitor">
      <div className="px-4 py-3 border-b border-terminal-border flex justify-between items-center">
        <div>
          <span className="font-mono text-xs text-terminal-fg-muted uppercase tracking-wider">
            HIGH-SIGNAL TRIPWIRE MONITOR
          </span>
          <span className="ml-2 terminal-badge terminal-badge-cyan text-[0.55rem]">
            DISCRETE RISK SENSORS
          </span>
        </div>
        <div className="font-mono text-xs text-terminal-fg-muted">
          5 / 5 Systems Monitored
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {TRIPWIRES.map((tw) => (
          <div key={tw.id} className="terminal-panel p-3 hover:border-terminal-accent/40 transition-colors">
            <div className="flex justify-between items-start gap-2 mb-1.5">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${
                    tw.status === 'triggered'
                      ? 'bg-terminal-danger animate-blink'
                      : tw.status === 'elevated'
                      ? 'bg-terminal-warning'
                      : 'bg-terminal-success'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-mono text-xs font-semibold text-terminal-fg">{tw.name}</span>
              </div>
              <span
                className={`font-mono text-[0.6rem] uppercase px-1.5 py-0.5 border ${
                  tw.status === 'triggered'
                    ? 'border-terminal-danger text-terminal-danger bg-terminal-danger/10'
                    : tw.status === 'elevated'
                    ? 'border-terminal-warning text-terminal-warning bg-terminal-warning/10'
                    : 'border-terminal-success text-terminal-success bg-terminal-success/10'
                }`}
              >
                {tw.status}
              </span>
            </div>

            <p className="font-mono text-[0.65rem] text-terminal-fg-muted leading-relaxed pl-4">
              {tw.details}
            </p>

            <div className="flex justify-between items-center pl-4 mt-2 font-mono text-[0.55rem] text-terminal-fg-muted/80">
              <span>Source: {tw.source}</span>
              <span>Checked: {tw.lastChecked}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

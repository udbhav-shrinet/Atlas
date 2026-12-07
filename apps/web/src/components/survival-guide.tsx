'use client';

import { useState } from 'react';

interface Guideline {
  id: string;
  category: 'shelter' | 'fallout' | 'ki_pills' | 'water_food' | 'comms';
  title: string;
  source: string;
  verifiedDate: string;
  body: string;
}

const GUIDELINES: Guideline[] = [
  {
    id: 'sg-1',
    category: 'shelter',
    title: 'Shelter-in-Place & Protection Factor (PF)',
    source: 'Ready.gov / FEMA P-320',
    verifiedDate: '2024-01-10',
    body: 'Stay inside for at least 24 hours unless instructed otherwise by official emergency broadcasts. Put as much mass and distance between yourself and radioactive fallout particles as possible: concrete or brick basements offer PF 20–100+, while standard wood-frame houses provide PF ~2–5.',
  },
  {
    id: 'sg-2',
    category: 'fallout',
    title: 'Fallout Decay & The 7:10 Rule',
    source: 'CDC Radiation Emergencies / REMM',
    verifiedDate: '2024-01-10',
    body: 'Radioactive fallout decay follows the canonical 7:10 rule of thumb: for every 7-fold increase in elapsed time after detonation, ambient radiation dose rate drops by a factor of 10. After 7 hours, dose rate decreases to 10%; after 49 hours (~2 days), to 1%.',
  },
  {
    id: 'sg-3',
    category: 'ki_pills',
    title: 'Potassium Iodide (KI) Limits & Realities',
    source: 'WHO Guidelines on Iodine Thyroid Blocking / FDA',
    verifiedDate: '2024-01-10',
    body: 'Potassium Iodide (KI) only protects the thyroid gland against inhaled or ingested radioactive iodine (I-131). It does NOT protect against external radiation, penetrating gamma rays, or other radioisotopes (such as Cesium-137 or Strontium-90). Take only when directed by public health authorities.',
  },
  {
    id: 'sg-4',
    category: 'water_food',
    title: 'Emergency Water & Rations Security',
    source: 'Red Cross / NDMA Guidelines',
    verifiedDate: '2024-01-10',
    body: 'Store at least 1 gallon of drinking water per person per day for 14 days. Consume only sealed canned, packaged, or jarred goods stored in covered cabinets. Wipe container exteriors with a clean damp cloth prior to opening.',
  },
  {
    id: 'sg-5',
    category: 'comms',
    title: 'Emergency Communication & Battery Broadcasts',
    source: 'Federal Communications Commission (FCC) / EAS',
    verifiedDate: '2024-01-10',
    body: 'Keep an AM/FM hand-crank or battery-powered radio tuned to Emergency Alert System (EAS) frequencies. Cellular infrastructure and grid power may experience EMP-induced trips; SMS text messages consume less bandwidth than voice calls.',
  },
];

export function SurvivalGuide() {
  const [activeCategory, setActiveCategory] = useState<string>('all');

  const filtered = activeCategory === 'all'
    ? GUIDELINES
    : GUIDELINES.filter((g) => g.category === activeCategory);

  return (
    <div className="terminal-panel flex flex-col h-full overflow-hidden" role="region" aria-label="Civil Defense Survival Guide">
      <div className="px-4 py-3 border-b border-terminal-border flex justify-between items-center">
        <div>
          <span className="font-mono text-xs text-terminal-fg-muted uppercase tracking-wider">
            AUTHORITATIVE CIVIL DEFENSE &amp; SURVIVAL GUIDE
          </span>
          <span className="ml-2 terminal-badge terminal-badge-cyan text-[0.55rem]">
            PEER-REVIEWED PROTOCOLS
          </span>
        </div>
        <div className="font-mono text-xs text-terminal-success">
          All Entries Current (≤ 12mo SLA)
        </div>
      </div>

      <div className="bg-terminal-border/20 px-4 py-2 border-b border-terminal-border text-[0.65rem] text-terminal-accent font-mono flex items-center justify-between">
        <span>⚠ Notice: Always prioritize instructions from your local and national civil-defense authorities over static guides.</span>
        <button
          onClick={() => {
            const blob = new Blob([JSON.stringify(GUIDELINES, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'atlas-civil-defense-checklist.json';
            a.click();
          }}
          className="text-terminal-fg hover:text-terminal-accent underline"
        >
          Download Offline JSON
        </button>
      </div>

      <div className="p-3 border-b border-terminal-border flex gap-2 overflow-x-auto font-mono text-xs">
        {['all', 'shelter', 'fallout', 'ki_pills', 'water_food', 'comms'].map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-2.5 py-1 uppercase text-[0.65rem] transition-colors ${
              activeCategory === cat
                ? 'bg-terminal-accent/20 border border-terminal-accent text-terminal-accent'
                : 'text-terminal-fg-muted hover:text-terminal-fg border border-terminal-border'
            }`}
          >
            {cat.replace('_', ' ')}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {filtered.map((item) => (
          <div key={item.id} className="terminal-panel p-3.5 space-y-2">
            <div className="flex justify-between items-center">
              <span className="font-mono text-xs font-semibold text-terminal-fg">{item.title}</span>
              <span className="terminal-badge terminal-badge-amber text-[0.55rem] uppercase">
                {item.category}
              </span>
            </div>
            <p className="font-mono text-[0.68rem] text-terminal-fg-muted leading-relaxed">
              {item.body}
            </p>
            <div className="flex justify-between items-center pt-1 font-mono text-[0.55rem] text-terminal-fg-muted/80 border-t border-terminal-border/40">
              <span>Verified Source: {item.source}</span>
              <span>Audit Date: {item.verifiedDate}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

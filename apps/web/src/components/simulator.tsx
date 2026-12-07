'use client';

import { useState } from 'react';

export interface ScenarioParameters {
  type: 'regional_limited' | 'inadvertent_escalation' | 'cyber_triggered' | 'crisis_miscalculation';
  deEscalationPact: boolean;
  hotlineActive: boolean;
  warningDissemination: boolean;
  shockMultiplier: number; // 0.5x to 2.0x
}

// Guardrail check: rejects weapon design, operational targeting, and casualty optimization
export function validateScenarioGuardrails(params: {
  customTargets?: string[];
  weaponYieldKt?: number;
}): { valid: boolean; error?: string } {
  if (params.customTargets && params.customTargets.length > 0) {
    return {
      valid: false,
      error: 'Dual-use safety violation: Specific geographic targeting coordinates are forbidden. Only abstract urban archetype classes are permitted.',
    };
  }
  if (params.weaponYieldKt !== undefined && (params.weaponYieldKt < 5 || params.weaponYieldKt > 50000)) {
    return {
      valid: false,
      error: 'Dual-use safety violation: Weapon yield parameters must remain within discrete canonical reference yield brackets.',
    };
  }
  return { valid: true };
}

export function Simulator() {
  const [scenarioType, setScenarioType] = useState<ScenarioParameters['type']>('crisis_miscalculation');
  const [deEscalationPact, setDeEscalationPact] = useState(true);
  const [hotlineActive, setHotlineActive] = useState(true);
  const [shockMultiplier, setShockMultiplier] = useState(1.0);

  // Baseline branch probabilities modulated by diplomacy & tension sliders
  const baseTension = scenarioType === 'crisis_miscalculation' ? 45 : scenarioType === 'regional_limited' ? 62 : 38;
  const mitigatedScore = Math.max(
    10,
    Math.min(
      95,
      Math.round(
        (baseTension * shockMultiplier) -
        (deEscalationPact ? 22 : 0) -
        (hotlineActive ? 15 : 0)
      )
    )
  );

  return (
    <div className="terminal-panel flex flex-col h-full overflow-hidden" role="region" aria-label="Crisis Escalation Simulator">
      <div className="px-4 py-3 border-b border-terminal-border flex justify-between items-center">
        <div>
          <span className="font-mono text-xs text-terminal-fg-muted uppercase tracking-wider">
            SCENARIO SIMULATOR &amp; COUNTERFACTUAL ENGINE
          </span>
          <span className="ml-2 terminal-badge terminal-badge-amber text-[0.55rem]">
            EDUCATIONAL MODEL ONLY
          </span>
        </div>
        <div className="font-mono text-xs text-terminal-accent">
          Simulated NERI: <span className="font-bold text-sm">{mitigatedScore}</span>/100
        </div>
      </div>

      <div className="bg-terminal-border/20 px-4 py-2 border-b border-terminal-border text-[0.65rem] text-terminal-warning font-mono">
        ℹ Dual-Use Guardrail: Abstract educational archetypes only. Weapon design, casualty optimization, and tactical strike targeting are strictly prohibited.
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Scenario archetype selector */}
        <div>
          <label className="font-mono text-xs text-terminal-fg-muted uppercase tracking-wider block mb-2">
            Abstract Scenario Archetype
          </label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'crisis_miscalculation', label: 'Crisis Miscalculation', desc: 'Tactical clash escalation during naval standoff' },
              { id: 'regional_limited', label: 'Limited Regional Exchange', desc: 'Breakdown of conventional deterrence in border sector' },
              { id: 'cyber_triggered', label: 'Cyber-Triggered C2 Failure', desc: 'Early warning spoofing via satellite telemetry disruption' },
              { id: 'inadvertent_escalation', label: 'Inadvertent Dual-Use Strike', desc: 'Conventional strike proximate to strategic nuclear depot' },
            ].map((sc) => (
              <button
                key={sc.id}
                onClick={() => setScenarioType(sc.id as ScenarioParameters['type'])}
                className={`terminal-panel p-2.5 text-left transition-colors ${
                  scenarioType === sc.id
                    ? 'border-terminal-accent bg-terminal-accent/10 text-terminal-accent'
                    : 'text-terminal-fg-muted hover:border-terminal-accent/40'
                }`}
              >
                <div className="font-mono text-xs font-semibold">{sc.label}</div>
                <div className="font-mono text-[0.6rem] text-terminal-fg-muted mt-1">{sc.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Counterfactual diplomacy levers */}
        <div className="terminal-panel p-3 space-y-3">
          <div className="font-mono text-xs text-terminal-fg-muted uppercase tracking-wider">
            Counterfactual De-escalation Levers
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs font-mono">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={deEscalationPact}
                onChange={(e) => setDeEscalationPact(e.target.checked)}
                className="w-3.5 h-3.5 accent-terminal-accent"
              />
              <span className="text-terminal-fg">Diplomatic De-escalation Protocol (-22 NERI)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={hotlineActive}
                onChange={(e) => setHotlineActive(e.target.checked)}
                className="w-3.5 h-3.5 accent-terminal-accent"
              />
              <span className="text-terminal-fg">Direct Bilateral Nuclear Hotline (-15 NERI)</span>
            </label>
          </div>

          <div className="pt-2">
            <div className="flex justify-between font-mono text-xs text-terminal-fg-muted mb-1">
              <span>Geopolitical Tension Shock Multiplier</span>
              <span className="text-terminal-accent">{shockMultiplier.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="2.0"
              step="0.1"
              value={shockMultiplier}
              onChange={(e) => setShockMultiplier(parseFloat(e.target.value))}
              className="w-full accent-terminal-accent bg-terminal-border h-1.5 cursor-pointer"
            />
            <div className="flex justify-between font-mono text-[0.55rem] text-terminal-fg-muted mt-1">
              <span>0.5x (Containment)</span>
              <span>1.0x (Baseline)</span>
              <span>2.0x (Systemic Shock)</span>
            </div>
          </div>
        </div>

        {/* Branching decision outcomes */}
        <div className="terminal-panel p-3">
          <div className="font-mono text-xs text-terminal-fg-muted uppercase tracking-wider mb-2">
            Branching Decision Pathway
          </div>
          <div className="space-y-2 text-xs font-mono">
            <div className="p-2 border-l-2 border-terminal-success bg-terminal-success/5 flex justify-between items-center">
              <div>
                <span className="text-terminal-success font-semibold">T+0h to T+24h: </span>
                <span className="text-terminal-fg">Emergency Hotline Verification &amp; Stand-down</span>
              </div>
              <span className="text-terminal-success text-[0.65rem]">{deEscalationPact && hotlineActive ? '78% Probability' : '32% Probability'}</span>
            </div>
            <div className="p-2 border-l-2 border-terminal-warning bg-terminal-warning/5 flex justify-between items-center">
              <div>
                <span className="text-terminal-warning font-semibold">T+24h to T+72h: </span>
                <span className="text-terminal-fg">Diplomatic Summit / Third-Party Mediation (Geneva)</span>
              </div>
              <span className="text-terminal-warning text-[0.65rem]">55% Probability</span>
            </div>
            <div className="p-2 border-l-2 border-terminal-danger bg-terminal-danger/5 flex justify-between items-center">
              <div>
                <span className="text-terminal-danger font-semibold">T+72h+: </span>
                <span className="text-terminal-fg">Escalation to Kahn Rung 12 (Direct Force Projection)</span>
              </div>
              <span className="text-terminal-danger text-[0.65rem]">{!deEscalationPact ? '44% Risk' : '8% Risk'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

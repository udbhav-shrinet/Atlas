'use client';

export function Methodology() {
  return (
    <div className="terminal-panel flex flex-col h-full overflow-hidden" role="region" aria-label="Methodology and Model Limitations">
      <div className="px-4 py-3 border-b border-terminal-border flex justify-between items-center">
        <div>
          <span className="font-mono text-xs text-terminal-fg-muted uppercase tracking-wider">
            METHODOLOGY, TARGET DEFINITION &amp; LIMITATIONS
          </span>
          <span className="ml-2 terminal-badge terminal-badge-amber text-[0.55rem]">
            MODEL CARD v0.1.0
          </span>
        </div>
        <div className="font-mono text-xs text-terminal-fg-muted">
          WCAG 2.2 AA Compliant
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 font-mono text-xs text-terminal-fg-muted">
        {/* Target Ladder */}
        <div className="terminal-panel p-3.5 space-y-2">
          <div className="font-mono text-xs font-semibold text-terminal-fg uppercase tracking-wider">
            Target Ladder Definition (T1 / T2 / T3)
          </div>
          <p className="text-[0.65rem] leading-relaxed">
            Nuclear detonation in conflict possesses zero post-WWII training data. Therefore, the prediction engine structures escalation into a three-tier target ladder:
          </p>
          <div className="space-y-1.5 text-[0.65rem]">
            <div className="p-2 border-l-2 border-terminal-secondary bg-terminal-secondary/5">
              <span className="text-terminal-secondary font-semibold">T1 (Supervised ML): </span>
              Onset of militarized interstate crisis or proxy escalation (historical ground truth from COW MID, ICB, and ACLED).
            </div>
            <div className="p-2 border-l-2 border-terminal-warning bg-terminal-warning/5">
              <span className="text-terminal-warning font-semibold">T2 (Analogues &amp; Bayesian Priors): </span>
              High-severity markers including official head-of-state nuclear rhetoric, alert-level shifts, and hotline severance.
            </div>
            <div className="p-2 border-l-2 border-terminal-danger bg-terminal-danger/5">
              <span className="text-terminal-danger font-semibold">T3 (Bayesian Network &amp; Expert Elicitation): </span>
              Actual employment of a nuclear device in active conflict, presented exclusively as wide calibrated probability bands.
            </div>
          </div>
        </div>

        {/* NERI Composite Index */}
        <div className="terminal-panel p-3.5 space-y-2">
          <div className="font-mono text-xs font-semibold text-terminal-fg uppercase tracking-wider">
            Nuclear Escalation Risk Index (NERI, 0–100)
          </div>
          <p className="text-[0.65rem] leading-relaxed">
            NERI is a rolling composite score derived from 10 normalized indicator domains (nuclear rhetoric, doctrine revisions, alert posture, missile tests, treaty adherence, mobilization, direct clashes, proxy wars, economic sanctions, and critical infrastructure cyber incidents). Each feature undergoes 90-day rolling min-max normalization with 1st/99th percentile outlier winsorization.
          </p>
        </div>

        {/* Epistemic Limitations */}
        <div className="terminal-panel p-3.5 space-y-2 border-terminal-warning/40">
          <div className="font-mono text-xs font-semibold text-terminal-warning uppercase tracking-wider">
            Model Limitations &amp; Blind Spots
          </div>
          <ul className="list-disc pl-4 space-y-1 text-[0.65rem] leading-relaxed">
            <li><strong className="text-terminal-fg">Rare-Event Constraint:</strong> High-order nuclear escalation has never occurred in the modern multi-polar era; predictive bands cannot guarantee accuracy for unprecedented black-swan triggers.</li>
            <li><strong className="text-terminal-fg">Information Asymmetry:</strong> The platform ingests unclassified public OSINT and registry feeds. Secret intelligence, classified DEFCON shifts, and closed-door leadership deliberation remain unobservable.</li>
            <li><strong className="text-terminal-fg">Media &amp; State Framing Bias:</strong> Scraped news streams reflect Western media density, automated translation noise, and state-media propaganda narratives (labeled and down-weighted accordingly).</li>
            <li><strong className="text-terminal-fg">Degraded Fallback:</strong> If a P0 data provider experiences upstream latency or API outage, the model automatically widens uncertainty intervals rather than imputing artificial precision.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

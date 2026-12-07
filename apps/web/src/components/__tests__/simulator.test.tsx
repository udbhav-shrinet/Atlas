import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Simulator, validateScenarioGuardrails } from '../simulator';
import { Tripwires } from '../tripwires';
import { SurvivalGuide } from '../survival-guide';
import { Methodology } from '../methodology';

describe('Simulator and Dual-Use Safety Guardrails', () => {
  it('strictly rejects specific targeting coordinates', () => {
    const result = validateScenarioGuardrails({
      customTargets: ['37.7749,-122.4194'],
    });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/forbidden/i);
  });

  it('strictly rejects non-canonical yield parameters', () => {
    const result = validateScenarioGuardrails({
      weaponYieldKt: 999999,
    });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/canonical reference yield brackets/i);
  });

  it('allows valid abstract archetypes', () => {
    const result = validateScenarioGuardrails({});
    expect(result.valid).toBe(true);
  });

  it('renders simulator with educational disclaimer', () => {
    render(<Simulator />);
    expect(screen.getByText(/EDUCATIONAL MODEL ONLY/i)).toBeInTheDocument();
    expect(screen.getByText(/Abstract Scenario Archetype/i)).toBeInTheDocument();
    expect(screen.getByText(/Crisis Miscalculation/i)).toBeInTheDocument();
  });

  it('modulates score when diplomacy levers are toggled', () => {
    render(<Simulator />);
    const pactCheckbox = screen.getByLabelText(/Diplomatic De-escalation Protocol/i);
    fireEvent.click(pactCheckbox); // Uncheck
    expect(screen.getByText(/Simulated NERI:/i)).toBeInTheDocument();
  });
});

describe('Tripwires Component', () => {
  it('renders discrete tripwire sensors', () => {
    render(<Tripwires />);
    expect(screen.getByText(/HIGH-SIGNAL TRIPWIRE MONITOR/i)).toBeInTheDocument();
    expect(screen.getByText(/Nuclear Test Seismic Signatures/i)).toBeInTheDocument();
    expect(screen.getByText(/Zaporizhzhia & Civil Nuclear Facility Attacks/i)).toBeInTheDocument();
  });
});

describe('SurvivalGuide Component', () => {
  it('renders cited guidelines and authoritative disclaimer', () => {
    render(<SurvivalGuide />);
    expect(screen.getByText(/AUTHORITATIVE CIVIL DEFENSE/i)).toBeInTheDocument();
    expect(screen.getByText(/Shelter-in-Place & Protection Factor/i)).toBeInTheDocument();
    expect(screen.getByText(/Fallout Decay & The 7:10 Rule/i)).toBeInTheDocument();
  });
});

describe('Methodology Component', () => {
  it('renders target ladder T1, T2, and T3 definitions', () => {
    render(<Methodology />);
    expect(screen.getByText(/Target Ladder Definition/i)).toBeInTheDocument();
    expect(screen.getByText(/T1 \(Supervised ML\)/i)).toBeInTheDocument();
    expect(screen.getByText(/T2 \(Analogues & Bayesian Priors\)/i)).toBeInTheDocument();
    expect(screen.getByText(/T3 \(Bayesian Network & Expert Elicitation\)/i)).toBeInTheDocument();
  });
});

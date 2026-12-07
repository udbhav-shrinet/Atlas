'use client';

import { useState } from 'react';
import { Gauge } from '@/components/gauge';
import { WorldMap } from '@/components/map';
import { Ticker } from '@/components/ticker';
import { TopDrivers } from '@/components/drivers';
import { HistoryChart } from '@/components/history-chart';
import { TimeMachine } from '@/components/time-machine';
import { Simulator } from '@/components/simulator';
import { Tripwires } from '@/components/tripwires';
import { SurvivalGuide } from '@/components/survival-guide';
import { Methodology } from '@/components/methodology';
import { Header } from '@/components/header';
import { Sidebar, type ActivePanelType } from '@/components/sidebar';
import { ProbabilityBands } from '@/components/probability-bands';
import { SourceStatus } from '@/components/source-status';
import { useNeriData } from '@/lib/api-client';

export function CommandCenter() {
  const { data: neriData, isLoading, error } = useNeriData();
  const [activePanel, setActivePanel] = useState<ActivePanelType>('drivers');

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center font-mono text-terminal-fg-muted">
        <div className="text-center space-y-4">
          <div className="flex items-center justify-center gap-2">
            <span className="text-2xl animate-blink">_</span>
            <span>INITIALIZING DEFCON ATLAS</span>
            <span className="text-2xl animate-blink">_</span>
          </div>
          <div className="w-64 h-1 bg-terminal-border rounded-none overflow-hidden">
            <div className="w-full h-full bg-terminal-accent animate-pulse-slow" />
          </div>
          <p className="text-sm">Loading telemetry...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-screen items-center justify-center font-mono text-terminal-danger">
        <div className="text-center space-y-4 terminal-panel p-8 max-w-md">
          <p className="text-lg">CONNECTION ERROR</p>
          <p className="text-sm text-terminal-fg-muted">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="terminal-btn-primary mt-4"
          >
            RETRY
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <Sidebar activePanel={activePanel} onPanelChange={setActivePanel} />

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <Header neriValue={neriData?.neri} neriUncertainty={neriData?.uncertainty} />

        {/* Dashboard Grid */}
        <div className="flex-1 flex overflow-hidden p-4 gap-4">
          {/* Left Column - Gauge + Map */}
          <div className="flex flex-col gap-4 w-96 flex-shrink-0">
            <Gauge
              value={neriData?.neri ?? 0}
              uncertainty={neriData?.uncertainty ?? 0}
              probabilityBands={neriData?.probability_bands}
              modelVersion={neriData?.model_version}
              lastUpdated={neriData?.last_updated}
            />
            <WorldMap
              hotspots={neriData?.hotspots ?? []}
              className="flex-1 min-h-0"
            />
          </div>

          {/* Center Column - Ticker + Breakdown/History/TimeMachine */}
          <div className="flex-1 flex flex-col gap-4 min-w-0">
            <Ticker items={neriData?.ticker_items ?? []} />

            <div className="flex-1 flex flex-col gap-4 min-h-0">
              {activePanel === 'drivers' && (
                <TopDrivers
                  breakdown={neriData?.breakdown ?? {}}
                  className="flex-1"
                />
              )}
              {activePanel === 'history' && (
                <HistoryChart
                  data={neriData?.history ?? []}
                  className="flex-1"
                />
              )}
              {activePanel === 'time-machine' && (
                <TimeMachine
                  className="flex-1"
                  onDateSelect={(date) => {
                    // Trigger Time Machine query
                    console.log('Time Machine date selected:', date);
                  }}
                />
              )}
              {activePanel === 'simulator' && <Simulator />}
              {activePanel === 'tripwires' && <Tripwires />}
              {activePanel === 'survival' && <SurvivalGuide />}
              {activePanel === 'methodology' && <Methodology />}
            </div>
          </div>

          {/* Right Column - Probability Bands + Source Status */}
          <div className="flex flex-col gap-4 w-80 flex-shrink-0">
            <ProbabilityBands
              bands={neriData?.probability_bands}
              className="flex-1"
            />
            <SourceStatus
              sources={neriData?.sources ?? []}
              className="flex-1"
            />
          </div>
        </div>
      </main>
    </div>
  );
}
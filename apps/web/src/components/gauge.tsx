'use client';

import { useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import { GaugeChart } from 'echarts/charts';
import { TitleComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { GaugeSeriesOption } from 'echarts/charts';

echarts.use([GaugeChart, TitleComponent, TooltipComponent, CanvasRenderer]);

interface GaugeProps {
  value: number;
  uncertainty: number;
  probabilityBands?: {
    '30d': { low: number; median: number; high: number };
    '1y': { low: number; median: number; high: number };
    '5y': { low: number; median: number; high: number };
  };
  modelVersion?: string;
  lastUpdated?: string;
  className?: string;
}

export function Gauge({
  value,
  uncertainty,
  probabilityBands,
  modelVersion,
  lastUpdated,
  className = '',
}: GaugeProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstanceRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    const chart = echarts.init(chartRef.current, null, { renderer: 'canvas' });
    chartInstanceRef.current = chart;

    const option = {
      backgroundColor: 'transparent',
      series: [
        {
          type: 'gauge',
          min: 0,
          max: 100,
          splitNumber: 10,
          startAngle: 225,
          endAngle: -45,
          clockwise: true,
          radius: '85%',
          center: ['50%', '65%'],
          axisLine: {
            lineStyle: {
              width: 8,
              color: [
                [0.3, '#00cc66'],
                [0.5, '#ffaa00'],
                [0.7, '#ff8800'],
                [1, '#ff3333'],
              ],
            },
          },
          axisTick: {
            show: true,
            length: 8,
            lineStyle: { color: '#1a1a1a', width: 1 },
            splitNumber: 5,
          },
          splitLine: {
            show: true,
            length: 16,
            lineStyle: { color: '#1a1a1a', width: 1 },
          },
          axisLabel: {
            show: true,
            distance: 18,
            color: '#888888',
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: 10,
            formatter: (value: number) => `${value}`,
          },
          pointer: {
            show: true,
            length: '65%',
            width: 3,
            icon: 'path://M2.9,0.7L2.9,0.7c-0.2,0-0.4,0.1-0.5,0.2l-4.8,4.8c-0.2,0.2-0.2,0.5,0,0.7l4.8,4.8c0.1,0.1,0.3,0.2,0.5,0.2s0.4-0.1,0.5-0.2L14,8.2c0.2-0.1,0.3-0.3,0.2-0.5L14.2,0.9c0.1-0.2,0-0.4-0.2-0.5L12.8,0.2c-0.2-0.1-0.4,0-0.5,0.1L3.4,5.1C3.3,5.2,3.2,5.4,3.2,5.6s0.1,0.4,0.3,0.5L12.8,12.6c0.2,0.1,0.4,0,0.5-0.1L14.2,11.9c0.1-0.1,0.1-0.3,0-0.4L4.2,2.3C4.1,2.2,3.9,2.1,3.7,2.1S3.3,2.2,3.2,2.3L2.9,2.7C2.8,2.8,2.7,3,2.7,3.2s0.1,0.4,0.2,0.5L12.8,12.6c0.2,0.1,0.4,0,0.5-0.1L14.2,11.9c0.1-0.1,0.1-0.3,0-0.4L4.2,2.3C4.1,2.2,3.9,2.1,3.7,2.1S3.3,2.2,3.2,2.3L2.9,2.7C2.8,2.8,2.7,3,2.7,3.2s0.1,0.4,0.2,0.5L12.8,12.6',
            itemStyle: { color: '#ffb000' },
          },
          detail: {
            show: false,
          },
          data: [{ value: Math.round(value * 10) / 10, name: 'NERI' }],
        } as GaugeSeriesOption,
      ],
      graphic: [
        // Center value
        {
          type: 'text',
          left: 'center',
          top: '50%',
          style: {
            text: `${value.toFixed(1)}`,
            font: 'bold 48px "JetBrains Mono", monospace',
            fill: '#ffb000',
          },
        },
        // Uncertainty
        {
          type: 'text',
          left: 'center',
          top: '60%',
          style: {
            text: `±${uncertainty.toFixed(1)}`,
            font: '12px "JetBrains Mono", monospace',
            fill: '#888888',
          },
        },
        // Label
        {
          type: 'text',
          left: 'center',
          top: '72%',
          style: {
            text: 'NERI (0–100)',
            font: '11px "IBM Plex Mono", monospace',
            fill: '#888888',
          },
        },
        // Model version
        {
          type: 'text',
          left: 'center',
          top: '82%',
          style: {
            text: `Model: ${modelVersion ?? 'v0.1.0-baseline'}`,
            font: '9px "IBM Plex Mono", monospace',
            fill: '#555555',
          },
        },
        // Last updated
        {
          type: 'text',
          left: 'center',
          top: '88%',
          style: {
            text: `Updated: ${lastUpdated ? new Date(lastUpdated).toLocaleTimeString() : '—'}`,
            font: '9px "IBM Plex Mono", monospace',
            fill: '#555555',
          },
        },
      ],
    };

    chart.setOption(option);

    // Handle resize
    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.dispose();
      chartInstanceRef.current = null;
    };
  }, [value, uncertainty, modelVersion, lastUpdated]);

  return (
    <div className={`terminal-panel relative ${className}`} style={{ height: '320px' }}>
      <div className="absolute top-3 left-3 font-mono text-xs text-terminal-fg-muted uppercase tracking-wider">
        NERI GAUGE
      </div>
      <div ref={chartRef} className="w-full h-full" role="img" aria-label={`NERI gauge showing ${value.toFixed(1)} with uncertainty ±${uncertainty.toFixed(1)}`} />
      
      {/* Probability Bands Mini */}
      {probabilityBands && (
        <div className="absolute bottom-3 left-3 right-3 border-t border-terminal-border pt-3 space-y-1.5">
          <div className="font-mono text-xs text-terminal-fg-muted uppercase tracking-wider">PROBABILITY BANDS</div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="terminal-panel p-2">
              <div className="font-mono text-xs text-terminal-fg-muted">30D</div>
              <div className="font-mono text-sm text-terminal-accent">
                {probabilityBands['30d'].median.toLocaleString(undefined, { style: 'percent', minimumFractionDigits: 2 })}
              </div>
              <div className="font-mono text-[0.6rem] text-terminal-fg-muted">
                {probabilityBands['30d'].low.toLocaleString(undefined, { style: 'percent', minimumFractionDigits: 2 })} – {probabilityBands['30d'].high.toLocaleString(undefined, { style: 'percent', minimumFractionDigits: 2 })}
              </div>
            </div>
            <div className="terminal-panel p-2">
              <div className="font-mono text-xs text-terminal-fg-muted">1Y</div>
              <div className="font-mono text-sm text-terminal-accent">
                {probabilityBands['1y'].median.toLocaleString(undefined, { style: 'percent', minimumFractionDigits: 2 })}
              </div>
              <div className="font-mono text-[0.6rem] text-terminal-fg-muted">
                {probabilityBands['1y'].low.toLocaleString(undefined, { style: 'percent', minimumFractionDigits: 2 })} – {probabilityBands['1y'].high.toLocaleString(undefined, { style: 'percent', minimumFractionDigits: 2 })}
              </div>
            </div>
            <div className="terminal-panel p-2">
              <div className="font-mono text-xs text-terminal-fg-muted">5Y</div>
              <div className="font-mono text-sm text-terminal-accent">
                {probabilityBands['5y'].median.toLocaleString(undefined, { style: 'percent', minimumFractionDigits: 2 })}
              </div>
              <div className="font-mono text-[0.6rem] text-terminal-fg-muted">
                {probabilityBands['5y'].low.toLocaleString(undefined, { style: 'percent', minimumFractionDigits: 2 })} – {probabilityBands['5y'].high.toLocaleString(undefined, { style: 'percent', minimumFractionDigits: 2 })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Disclaimer and Metadata */}
      <div className="absolute bottom-2 left-3 right-3 text-[0.55rem] text-terminal-fg-muted text-center flex items-center justify-between px-2">
        <span>{modelVersion ?? 'v0.1.0'}</span>
        <span>Analytical estimate — not an official warning system</span>
        <span>{lastUpdated ? new Date(lastUpdated).toLocaleDateString() : ''}</span>
      </div>
    </div>
  );
}
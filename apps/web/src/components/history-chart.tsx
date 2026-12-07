'use client';

import { useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { TitleComponent, TooltipComponent, GridComponent, LegendComponent, DataZoomComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { HistoryPoint } from '@/lib/api-client';

echarts.use([LineChart, TitleComponent, TooltipComponent, GridComponent, LegendComponent, DataZoomComponent, CanvasRenderer]);

interface HistoryChartProps {
  data: HistoryPoint[];
  className?: string;
}

export function HistoryChart({ data, className = '' }: HistoryChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstanceRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    const chart = echarts.init(chartRef.current, null, { renderer: 'canvas' });
    chartInstanceRef.current = chart;

    const dates = data.map((d) => d.date);
    const neriValues = data.map((d) => d.neri);
    const uncertaintyValues = data.map((d) => d.uncertainty);

    const upperBound = data.map((d, i) => d.neri + d.uncertainty);
    const lowerBound = data.map((d, i) => Math.max(0, d.neri - d.uncertainty));

    const option = {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(17, 17, 17, 0.95)',
        borderColor: '#1a1a1a',
        borderWidth: 1,
        textStyle: { fontFamily: 'JetBrains Mono, monospace', fontSize: 11 },
        formatter: (params: any) => {
          const p = params[0];
          const idx = p.dataIndex;
          return `
            <div style="font-family: 'JetBrains Mono', monospace;">
              <div style="color: #ffb000; margin-bottom: 4px;">${dates[idx]}</div>
              <div style="color: #e8e8e8;">NERI: <strong>${neriValues[idx].toFixed(1)}</strong></div>
              <div style="color: #888888;">Uncertainty: ±${uncertaintyValues[idx].toFixed(1)}</div>
              <div style="color: #888888;">Range: ${lowerBound[idx].toFixed(1)} – ${upperBound[idx].toFixed(1)}</div>
              <div style="color: #00d4aa; margin-top: 4px;">Top Driver: ${data[idx].top_driver}</div>
            </div>
          `;
        },
      },
      legend: {
        show: true,
        top: 8,
        left: 'center',
        textStyle: { color: '#888888', fontFamily: 'JetBrains Mono, monospace', fontSize: 10 },
        itemWidth: 12,
        itemHeight: 8,
        data: [
          { name: 'NERI', icon: 'line', lineStyle: { color: '#ffb000', width: 2 } },
          { name: 'Uncertainty Band', icon: 'rect', itemStyle: { color: 'rgba(255,176,0,0.15)' } },
        ],
      },
      grid: {
        top: 40,
        left: 50,
        right: 20,
        bottom: 60,
      },
      xAxis: {
        type: 'category',
        data: dates,
        boundaryGap: false,
        axisLine: { lineStyle: { color: '#1a1a1a' } },
        axisTick: { show: false },
        axisLabel: {
          color: '#555555',
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 9,
          interval: Math.max(1, Math.floor(dates.length / 12)),
          formatter: (value: string) => value.slice(5), // Show MM-DD
        },
        splitLine: { show: true, lineStyle: { color: '#1a1a1a', type: 'dashed' } },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 100,
        axisLine: { lineStyle: { color: '#1a1a1a' } },
        axisTick: { show: false },
        axisLabel: {
          color: '#555555',
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 10,
          formatter: (value: number) => `${value}`,
        },
        splitLine: { show: true, lineStyle: { color: '#1a1a1a', type: 'dashed' } },
      },
      dataZoom: [
        {
          type: 'inside',
          start: 0,
          end: 100,
        },
        {
          type: 'slider',
          show: true,
          bottom: 10,
          left: 50,
          right: 20,
          height: 16,
          backgroundColor: '#111111',
          borderColor: '#1a1a1a',
          fillerColor: 'rgba(255,176,0,0.2)',
          handleStyle: { color: '#ffb000' },
          textStyle: { color: '#555555', fontFamily: 'JetBrains Mono, monospace', fontSize: 9 },
        },
      ],
      series: [
        {
          name: 'Uncertainty Band',
          type: 'line',
          data: upperBound,
          smooth: true,
          showSymbol: false,
          lineStyle: { color: 'rgba(255,176,0,0)', width: 0 },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(255,176,0,0.15)' },
                { offset: 1, color: 'rgba(255,176,0,0.02)' },
              ],
            },
          },
          z: 1,
        },
        {
          name: 'Lower Bound',
          type: 'line',
          data: lowerBound,
          smooth: true,
          showSymbol: false,
          lineStyle: { color: 'rgba(255,176,0,0)', width: 0 },
        },
        {
          name: 'NERI',
          type: 'line',
          data: neriValues,
          smooth: true,
          symbol: 'circle',
          symbolSize: 3,
          lineStyle: { color: '#ffb000', width: 2 },
          itemStyle: { color: '#ffb000', borderColor: '#0a0a0a', borderWidth: 1 },
          emphasis: { focus: 'series' },
          z: 10,
        },
      ],
    };

    chart.setOption(option);

    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.dispose();
      chartInstanceRef.current = null;
    };
  }, [data]);

  return (
    <div className={`terminal-panel flex flex-col ${className}`}>
      <div className="px-4 py-3 border-b border-terminal-border">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs text-terminal-fg-muted uppercase tracking-wider">
            NERI HISTORY
          </span>
          <div className="flex items-center gap-4 font-mono text-xs">
            <span className="flex items-center gap-1">
              <span className="w-3 h-0.5 bg-terminal-accent" />
              <span className="text-terminal-fg-muted">NERI</span>
            </span>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 bg-terminal-accent/15 border border-terminal-accent/30" />
              <span className="text-terminal-fg-muted">±Uncertainty</span>
            </span>
          </div>
        </div>
      </div>
      <div ref={chartRef} className="flex-1 min-h-0" role="img" aria-label="NERI historical trend chart" />
    </div>
  );
}
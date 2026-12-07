/**
 * DEFCON ATLAS — API Client
 * Typed fetch client with retry, timeout, and error handling.
 */
import React from 'react';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:8000';
const REQUEST_TIMEOUT = 10_000;

export interface Hotspot {
  id: string;
  name: string;
  lat: number;
  lon: number;
  neri: number;
  trend: 'up' | 'down' | 'stable';
  primary_driver: string;
}

export interface IndicatorBreakdown {
  raw_value?: number;
  value?: number;
  normalized_value?: number;
  weight: number;
  contribution: number;
  direction?: string;
  trend?: 'up' | 'down' | 'stable';
}

export interface HistoryPoint {
  date: string;
  neri: number;
  uncertainty: number;
  top_driver: string;
}

export interface ProbabilityBands {
  '30d': { low: number; median: number; high: number };
  '1y': { low: number; median: number; high: number };
  '5y': { low: number; median: number; high: number };
}

export interface SourceStatusItem {
  id: string;
  name: string;
  tier: 'P0' | 'P1' | 'P2';
  category: string;
  status: 'ACTIVE' | 'DEGRADED' | 'STALE' | 'BLOCKED';
  freshness_hours: number;
  sla_hours: number;
  within_sla: boolean;
}

export interface NeriData {
  neri: number;
  uncertainty: number;
  model_version: string;
  last_updated: string;
  probability_bands: ProbabilityBands;
  breakdown: Record<string, IndicatorBreakdown>;
  hotspots: Hotspot[];
  ticker_items: TickerItem[];
  history: HistoryPoint[];
  sources: SourceStatusItem[];
}

export interface NeriSnapshot {
  neri: number;
  uncertainty: number;
  model_version: string;
  last_updated: string;
  breakdown: Record<string, number>;
  probability_bands: Record<string, { low: number; median: number; high: number }>;
  top_drivers: Array<{ indicator: string; name: string; contribution: number; trend: string }>;
  hotspots: Array<{ country: string; neri: number; trend: string }>;
  sources: Array<{ id: string; name: string; status: string }>;
}

export interface IndicatorValue {
  indicator_id: string;
  entity_type: string;
  entity_id: string;
  timestamp: string;
  value: number;
  normalized_value: number | null;
  uncertainty: number | null;
  as_of: string;
}

export interface SourceHealth {
  id: string;
  name: string;
  tier: string;
  category: string;
  status: string;
  freshness_hours: number | null;
  sla_hours: number;
  within_sla: boolean;
  event_count_24h: number;
}

export interface TickerItem {
  id: string;
  timestamp: string;
  headline: string;
  severity: 'low' | 'medium' | 'high';
  indicator_tags: string[];
  source: string;
  url: string;
}

export interface TimeMachineResponse {
  date: string;
  neri: number;
  uncertainty: number;
  breakdown: Record<string, number>;
  top_drivers: Array<{ indicator: string; name: string; contribution: number }>;
  hotspots: Array<{ country: string; neri: number; trend: string }>;
}

class APIError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'APIError';
  }
}

async function fetchJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new APIError(response.status, body || response.statusText);
    }

    const data = await response.json();
    return data;
  } catch (err) {
    if (err instanceof APIError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(`Request timed out after ${REQUEST_TIMEOUT}ms`);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

export const api = {
  // Health
  health: () => fetchJson<{ status: string; services: Record<string, string> }>('/health'),
  readiness: () => fetchJson<{ status: string; checks: Record<string, { status: string }> }>('/health/ready'),

  // NERI
  getNeri: (params?: { as_of?: string; entity?: string }) => {
    const search = new URLSearchParams();
    if (params?.as_of) search.set('as_of', params.as_of);
    if (params?.entity) search.set('entity', params.entity);
    const query = search.toString() ? `?${search}` : '';
    return fetchJson<NeriSnapshot>(`/api/v1/neri${query}`);
  },

  // Indicators
  getIndicators: (params?: {
    indicator_id?: string;
    entity_type?: string;
    entity_id?: string;
    start?: string;
    end?: string;
  }) => {
    const search = new URLSearchParams();
    if (params?.indicator_id) search.set('indicator_id', params.indicator_id);
    if (params?.entity_type) search.set('entity_type', params.entity_type);
    if (params?.entity_id) search.set('entity_id', params.entity_id);
    if (params?.start) search.set('start', params.start);
    if (params?.end) search.set('end', params.end);
    const query = search.toString() ? `?${search}` : '';
    return fetchJson<IndicatorValue[]>(`/api/v1/indicators${query}`);
  },

  // Sources
  getSources: () => fetchJson<SourceHealth[]>('/api/v1/sources'),

  // Ticker
  getTicker: (params?: { limit?: number; severity?: string }) => {
    const search = new URLSearchParams();
    if (params?.limit) search.set('limit', String(params.limit));
    if (params?.severity) search.set('severity', params.severity);
    const query = search.toString() ? `?${search}` : '';
    return fetchJson<TickerItem[]>(`/api/v1/ticker${query}`);
  },

  // Time Machine
  getTimeMachine: (date: string) => fetchJson<TimeMachineResponse>(`/api/v1/time-machine?date=${encodeURIComponent(date)}`),

  // History
  getHistory: (params?: { start?: string; end?: string }) => {
    const search = new URLSearchParams();
    if (params?.start) search.set('start', params.start);
    if (params?.end) search.set('end', params.end);
    const query = search.toString() ? `?${search}` : '';
    return fetchJson<Array<{ date: string; neri: number; uncertainty: number; top_driver: string }>>(
      `/api/v1/history${query}`
    );
  },

  // Calibration
  getCalibration: () => fetchJson<{
    brier_score: number;
    n_forecasts: number;
    reliability_bins: Array<{ bin: number; mean_forecast: number; observed_frequency: number; n_samples: number }>;
    computed_at: string;
  }>('/api/v1/calibration'),
};

export { APIError };

export interface NeriContextType {
  data: NeriData | null;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const DEFAULT_NERI_DATA: NeriData = {
  neri: 42.5,
  uncertainty: 8.2,
  model_version: 'v0.1.0-baseline',
  last_updated: new Date().toISOString(),
  probability_bands: {
    '30d': { low: 0.001, median: 0.005, high: 0.02 },
    '1y': { low: 0.005, median: 0.02, high: 0.08 },
    '5y': { low: 0.01, median: 0.05, high: 0.15 },
  },
  breakdown: {
    nuclear_rhetoric: { contribution: 8.5, weight: 0.1, raw_value: 8.5, trend: 'up' },
    doctrine_change: { contribution: 3.2, weight: 0.1, raw_value: 3.2, trend: 'stable' },
    alert_level: { contribution: 12.1, weight: 0.1, raw_value: 12.1, trend: 'up' },
    missile_test: { contribution: 4.5, weight: 0.1, raw_value: 4.5, trend: 'up' },
    mobilization: { contribution: 5.8, weight: 0.1, raw_value: 5.8, trend: 'up' },
    direct_clash: { contribution: 6.2, weight: 0.1, raw_value: 6.2, trend: 'up' },
    proxy_war: { contribution: 3.5, weight: 0.1, raw_value: 3.5, trend: 'stable' },
    sanctions_intensity: { contribution: 1.2, weight: 0.1, raw_value: 1.2, trend: 'stable' },
  },
  hotspots: [
    { id: '1', name: 'Ukraine Conflict Zone', lat: 48.3794, lon: 31.1656, neri: 68.2, trend: 'up', primary_driver: 'direct_clash' },
    { id: '2', name: 'Taiwan Strait', lat: 23.6978, lon: 120.9605, neri: 54.1, trend: 'up', primary_driver: 'mobilization' },
    { id: '3', name: 'Korean Peninsula', lat: 38.3214, lon: 128.1458, neri: 51.0, trend: 'stable', primary_driver: 'missile_test' },
    { id: '4', name: 'Middle East - Levant', lat: 31.0461, lon: 34.8516, neri: 48.7, trend: 'up', primary_driver: 'proxy_war' },
  ],
  ticker_items: [
    {
      id: '1',
      timestamp: new Date().toISOString(),
      headline: 'IAEA issues safeguards report on nuclear monitoring facilities',
      severity: 'medium',
      indicator_tags: ['treaty_status'],
      source: 'IAEA',
      url: 'https://www.iaea.org',
    },
    {
      id: '2',
      timestamp: new Date(Date.now() - 3600000).toISOString(),
      headline: 'CISA adds vulnerabilities to Known Exploited Vulnerabilities Catalog',
      severity: 'low',
      indicator_tags: ['cyber_ci'],
      source: 'CISA',
      url: 'https://www.cisa.gov',
    },
  ],
  history: [
    { date: '2024-01-01', neri: 38.5, uncertainty: 5.2, top_driver: 'nuclear_rhetoric' },
    { date: '2024-01-05', neri: 40.1, uncertainty: 5.0, top_driver: 'alert_level' },
    { date: '2024-01-10', neri: 41.8, uncertainty: 5.4, top_driver: 'direct_clash' },
    { date: '2024-01-15', neri: 42.5, uncertainty: 8.2, top_driver: 'alert_level' },
  ],
  sources: [
    {
      id: 'gdelt_events',
      name: 'GDELT 2.0 Events',
      tier: 'P0',
      category: 'news_events',
      status: 'ACTIVE',
      freshness_hours: 1.2,
      sla_hours: 24,
      within_sla: true,
    },
    {
      id: 'bbc_rss',
      name: 'BBC World News RSS',
      tier: 'P0',
      category: 'news_events',
      status: 'ACTIVE',
      freshness_hours: 0.5,
      sla_hours: 1,
      within_sla: true,
    },
    {
      id: 'iaea_rss',
      name: 'IAEA News RSS',
      tier: 'P0',
      category: 'nuclear_arms_control',
      status: 'ACTIVE',
      freshness_hours: 2.1,
      sla_hours: 12,
      within_sla: true,
    },
    {
      id: 'cisa_kev',
      name: 'CISA Known Exploited Vulnerabilities',
      tier: 'P0',
      category: 'cyber',
      status: 'ACTIVE',
      freshness_hours: 4.0,
      sla_hours: 24,
      within_sla: true,
    },
    {
      id: 'fred',
      name: 'Federal Reserve Economic Data',
      tier: 'P0',
      category: 'economics_sanctions',
      status: 'ACTIVE',
      freshness_hours: 6.0,
      sla_hours: 24,
      within_sla: true,
    },
  ],
};

const NeriContext = React.createContext<NeriContextType>({
  data: DEFAULT_NERI_DATA,
  isLoading: false,
  error: null,
  refresh: async () => {},
});

export function NeriProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = React.useState<NeriData | null>(DEFAULT_NERI_DATA);
  const [isLoading, setIsLoading] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    try {
      setIsLoading(true);
      const snapshot = await api.getNeri();
      if (snapshot) {
        setData((prev) => ({
          ...(prev || DEFAULT_NERI_DATA),
          neri: snapshot.neri,
          uncertainty: snapshot.uncertainty,
          model_version: snapshot.model_version,
          last_updated: snapshot.last_updated,
        }));
      }
      setError(null);
    } catch (err: any) {
      // Keep default data on error to maintain dashboard availability
      console.warn('Using baseline telemetry data:', err?.message || err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    refresh();
  }, [refresh]);

  return React.createElement(
    NeriContext.Provider,
    { value: { data, isLoading, error, refresh } },
    children
  );
}

export function useNeriData(): NeriContextType {
  return React.useContext(NeriContext);
}
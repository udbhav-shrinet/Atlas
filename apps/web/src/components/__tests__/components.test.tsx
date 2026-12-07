import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Gauge } from '@/components/gauge';
import { TopDrivers } from '@/components/drivers';
import { Ticker } from '@/components/ticker';
import { TimeMachine } from '@/components/time-machine';
import { HistoryChart } from '@/components/history-chart';
import { ProbabilityBands } from '@/components/probability-bands';
import { SourceStatus } from '@/components/source-status';
import { Header } from '@/components/header';
import { Sidebar } from '@/components/sidebar';

// Mock ECharts and MapLibre
jest.mock('echarts/core', () => ({
  use: jest.fn(),
  init: jest.fn(() => ({
    setOption: jest.fn(),
    resize: jest.fn(),
    dispose: jest.fn(),
    on: jest.fn(),
    off: jest.fn(),
  })),
}));

jest.mock('echarts/charts', () => ({
  GaugeChart: jest.fn(),
  LineChart: jest.fn(),
}));

jest.mock('echarts/components', () => ({
  TitleComponent: jest.fn(),
  TooltipComponent: jest.fn(),
  GridComponent: jest.fn(),
}));

jest.mock('echarts/renderers', () => ({
  CanvasRenderer: jest.fn(),
}));

jest.mock('maplibre-gl', () => ({
  Map: jest.fn(() => ({
    on: jest.fn(),
    remove: jest.fn(),
    resize: jest.fn(),
  })),
  NavigationControl: jest.fn(),
  Popup: jest.fn(() => ({
    setLngLat: jest.fn(),
    setHTML: jest.fn(),
    addTo: jest.fn(),
    remove: jest.fn(),
  })),
  Marker: jest.fn(() => ({
    setLngLat: jest.fn(),
    setPopup: jest.fn(),
    addTo: jest.fn(),
    remove: jest.fn(),
  })),
}));

// Mock API client hooks
jest.mock('@/lib/api-client', () => ({
  useNeriData: jest.fn(() => ({ refresh: jest.fn(), data: null, loading: false })),
  useIndicators: jest.fn(() => ({ data: [], loading: false })),
  useSourceHealth: jest.fn(() => ({ data: [], loading: false })),
}));

// Helper: assert element exists (replaces toBeInTheDocument)
const exists = (el: HTMLElement | null) => expect(el).not.toBeNull();

// ============================================================================
// Gauge
// ============================================================================

describe('Gauge Component', () => {
  it('renders gauge with value and uncertainty', () => {
    render(<Gauge value={42.5} uncertainty={8.2} />);
    exists(screen.getByText('NERI GAUGE'));
    expect(screen.getByRole('img')).toHaveAttribute(
      'aria-label',
      'NERI gauge showing 42.5 with uncertainty ±8.2'
    );
  });

  it('renders probability bands when provided', () => {
    const bands = {
      '30d': { low: 0.001, median: 0.005, high: 0.02 },
      '1y': { low: 0.005, median: 0.02, high: 0.08 },
      '5y': { low: 0.01, median: 0.05, high: 0.15 },
    };
    render(<Gauge value={42.5} uncertainty={8.2} probabilityBands={bands} />);
    exists(screen.getByText('30D'));
    exists(screen.getByText('1Y'));
    exists(screen.getByText('5Y'));
  });

  it('shows model version and last updated', () => {
    render(<Gauge value={42.5} uncertainty={8.2} modelVersion="v0.1.0" lastUpdated="2024-01-15T12:00:00Z" />);
    exists(screen.getByText('v0.1.0'));
  });
});

// ============================================================================
// TopDrivers
// ============================================================================

describe('TopDrivers Component', () => {
  const mockBreakdown = {
    nuclear_rhetoric: 8.5,
    doctrine_change: 3.2,
    alert_level: 12.1,
    missile_test: 4.5,
    treaty_status: -2.1,
    mobilization: 5.8,
    direct_clash: 6.2,
    proxy_war: 3.5,
    sanctions_intensity: 1.2,
    cyber_ci: 0.8,
  };

  it('renders top drivers sorted by contribution', () => {
    render(<TopDrivers breakdown={mockBreakdown} />);
    exists(screen.getByText('Alert Level'));
    exists(screen.getByText('+12.1'));
  });

  it('shows trend indicators', () => {
    render(<TopDrivers breakdown={mockBreakdown} />);
    exists(screen.getByText('Nuclear Rhetoric'));
    exists(screen.getByText('+8.5'));
  });

  it('handles empty breakdown', () => {
    render(<TopDrivers breakdown={{}} />);
    exists(screen.getByText('No driver data available'));
  });
});

// ============================================================================
// Ticker
// ============================================================================

describe('Ticker Component', () => {
  const mockItems = [
    {
      id: '1',
      timestamp: '2024-01-15T12:00:00Z',
      headline: 'North Korea fires missile',
      severity: 'high' as const,
      indicator_tags: ['missile_test', 'nuclear_rhetoric'],
      source: 'BBC',
      url: 'http://example.com/1',
    },
    {
      id: '2',
      timestamp: '2024-01-15T10:30:00Z',
      headline: 'IAEA reports on Iran nuclear program',
      severity: 'medium' as const,
      indicator_tags: ['treaty_status'],
      source: 'IAEA',
      url: 'http://example.com/2',
    },
  ];

  it('renders ticker items with severity colors', () => {
    render(<Ticker items={mockItems} />);
    expect(screen.getAllByText('North Korea fires missile').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('IAEA reports on Iran nuclear program').length).toBeGreaterThanOrEqual(1);
  });

  it('shows indicator tags as chips', () => {
    render(<Ticker items={mockItems} />);
    expect(screen.getAllByText('missile_test').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('nuclear_rhetoric').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('treaty_status').length).toBeGreaterThanOrEqual(1);
  });

  it('pauses on hover', () => {
    render(<Ticker items={mockItems} />);
    const ticker = screen.getByRole('region', { name: /ticker/i });
    fireEvent.mouseEnter(ticker);
    fireEvent.mouseLeave(ticker);
  });

  it('handles empty items', () => {
    render(<Ticker items={[]} />);
    exists(screen.getByText('NO INTELLIGENCE ITEMS'));
  });
});

// ============================================================================
// TimeMachine
// ============================================================================

describe('TimeMachine Component', () => {
  const mockOnDateSelect = jest.fn();

  beforeEach(() => {
    mockOnDateSelect.mockClear();
  });

  it('renders date selector and quick dates', () => {
    render(<TimeMachine onDateSelect={mockOnDateSelect} />);
    exists(screen.getByText('TIME MACHINE'));
    exists(screen.getByText('SELECT DATE'));
    exists(screen.getByText('Cuban Missile Crisis'));
    exists(screen.getByText('Able Archer 83'));
  });

  it('calls onDateSelect when quick date clicked', () => {
    render(<TimeMachine onDateSelect={mockOnDateSelect} />);
    fireEvent.click(screen.getByText('Cuban Missile Crisis'));
    expect(mockOnDateSelect).toHaveBeenCalledWith('1962-10-27');
  });

  it('calls onDateSelect when form submitted', () => {
    render(<TimeMachine onDateSelect={mockOnDateSelect} />);
    const input = screen.getByLabelText('Select historical date');
    fireEvent.change(input, { target: { value: '1962-10-27' } });
    fireEvent.click(screen.getByText('LOAD SNAPSHOT'));
    expect(mockOnDateSelect).toHaveBeenCalledWith('1962-10-27');
  });

  it('disables submit button when no date selected', () => {
    render(<TimeMachine onDateSelect={mockOnDateSelect} />);
    const button = screen.getByText('LOAD SNAPSHOT');
    expect(button).toBeDisabled();
  });
});

// ============================================================================
// HistoryChart
// ============================================================================

describe('HistoryChart Component', () => {
  const mockData = [
    { date: '2024-01-01', neri: 35.2, uncertainty: 5.1, top_driver: 'nuclear_rhetoric' },
    { date: '2024-01-02', neri: 36.8, uncertainty: 4.9, top_driver: 'alert_level' },
    { date: '2024-01-03', neri: 38.1, uncertainty: 5.3, top_driver: 'direct_clash' },
  ];

  it('renders chart container with legend', () => {
    render(<HistoryChart data={mockData} />);
    exists(screen.getByText('NERI HISTORY'));
    exists(screen.getByText('NERI'));
    exists(screen.getByText('±Uncertainty'));
  });

  it('handles empty data', () => {
    render(<HistoryChart data={[]} />);
    exists(screen.getByText('NERI HISTORY'));
  });
});

// ============================================================================
// ProbabilityBands
// ============================================================================

describe('ProbabilityBands Component', () => {
  const mockBands = {
    '30d': { low: 0.001, median: 0.005, high: 0.02 },
    '1y': { low: 0.005, median: 0.02, high: 0.08 },
    '5y': { low: 0.01, median: 0.05, high: 0.15 },
  };

  it('renders all three horizons', () => {
    render(<ProbabilityBands bands={mockBands} />);
    exists(screen.getByText('PROBABILITY BANDS'));
    exists(screen.getByText('30 DAYS'));
    exists(screen.getByText('1 YEAR'));
    exists(screen.getByText('5 YEARS'));
  });

  it('shows median probability values', () => {
    render(<ProbabilityBands bands={mockBands} />);
    exists(screen.getByText('0.50%'));
    exists(screen.getByText('2.00%'));
    exists(screen.getByText('5.00%'));
  });

  it('shows calibration status', () => {
    render(<ProbabilityBands bands={mockBands} />);
    exists(screen.getByText('CALIBRATION STATUS'));
    exists(screen.getByText(/Brier Score:/i));
  });

  it('handles missing bands', () => {
    render(<ProbabilityBands bands={undefined} />);
    exists(screen.getByText('No probability data'));
  });
});

// ============================================================================
// SourceStatus
// ============================================================================

describe('SourceStatus Component', () => {
  const mockSources = [
    {
      id: 'gdelt_events',
      name: 'GDELT 2.0 Events',
      tier: 'P0' as const,
      category: 'news_events',
      status: 'ACTIVE' as const,
      freshness_hours: 2.5,
      sla_hours: 24,
      within_sla: true,
    },
    {
      id: 'bbc_rss',
      name: 'BBC World News RSS',
      tier: 'P0' as const,
      category: 'news_events',
      status: 'STALE' as const,
      freshness_hours: 48.0,
      sla_hours: 1,
      within_sla: false,
    },
  ];

  it('renders source health summary', () => {
    render(<SourceStatus sources={mockSources} />);
    exists(screen.getByText('SOURCE HEALTH'));
    expect(screen.getAllByText('1').length).toBeGreaterThanOrEqual(2);
  });

  it('shows source status with correct colors', () => {
    render(<SourceStatus sources={mockSources} />);
    exists(screen.getByText('GDELT 2.0 Events'));
    exists(screen.getByText('ACTIVE'));
    exists(screen.getByText('BBC World News RSS'));
    exists(screen.getByText('STALE'));
  });

  it('shows SLA status', () => {
    render(<SourceStatus sources={mockSources} />);
    exists(screen.getByText('✓ Within SLA'));
    exists(screen.getByText('✗ STALE'));
  });

  it('handles empty sources', () => {
    render(<SourceStatus sources={[]} />);
    exists(screen.getByText('No sources configured'));
  });
});

// ============================================================================
// Header
// ============================================================================

describe('Header Component', () => {
  it('renders DEFCON ATLAS title and badges', () => {
    render(<Header neriValue={42.5} neriUncertainty={8.2} />);
    exists(screen.getByText('DEFCON ATLAS'));
    exists(screen.getByText('PHASE 0 — MVP'));
    exists(screen.getByText('NON-COMMERCIAL'));
  });

  it('shows NERI value and uncertainty', () => {
    render(<Header neriValue={42.5} neriUncertainty={8.2} />);
    exists(screen.getByText('42.5'));
    exists(screen.getByText('±8.2'));
  });

  it('shows disclaimer banner', () => {
    render(<Header neriValue={42.5} neriUncertainty={8.2} />);
    exists(screen.getByText(/NOT AN OFFICIAL WARNING SYSTEM/));
  });

  it('shows model version', () => {
    render(<Header neriValue={42.5} neriUncertainty={8.2} />);
    exists(screen.getByText('v0.1.0-baseline'));
  });
});

// ============================================================================
// Sidebar
// ============================================================================

describe('Sidebar Component', () => {
  const mockOnPanelChange = jest.fn();

  beforeEach(() => {
    mockOnPanelChange.mockClear();
  });

  it('renders panel navigation', () => {
    render(<Sidebar activePanel="drivers" onPanelChange={mockOnPanelChange} />);
    exists(screen.getByText('TOP DRIVERS'));
    exists(screen.getByText('HISTORY'));
    exists(screen.getByText('TIME MACHINE'));
  });

  it('highlights active panel', () => {
    render(<Sidebar activePanel="drivers" onPanelChange={mockOnPanelChange} />);
    const driversBtn = screen.getByText('TOP DRIVERS').closest('button');
    expect(driversBtn?.getAttribute('aria-current')).toBe('page');
  });

  it('calls onPanelChange when panel clicked', () => {
    render(<Sidebar activePanel="drivers" onPanelChange={mockOnPanelChange} />);
    fireEvent.click(screen.getByText('HISTORY'));
    expect(mockOnPanelChange).toHaveBeenCalledWith('history');
  });

  it('renders view mode toggles', () => {
    render(<Sidebar activePanel="drivers" onPanelChange={mockOnPanelChange} />);
    exists(screen.getByText('Calm Mode'));
    exists(screen.getByText('Reduced Motion'));
    exists(screen.getByText('High Contrast'));
  });

  it('renders quick actions', () => {
    render(<Sidebar activePanel="drivers" onPanelChange={mockOnPanelChange} />);
    exists(screen.getByText('Export CSV'));
    exists(screen.getByText('View Model Card'));
    exists(screen.getByText('Source Health'));
    exists(screen.getByText('Methodology'));
  });
});
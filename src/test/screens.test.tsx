import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { FIXTURES } from './fixtures';
import { clearDatasetCache } from '../data/loader';
import App from '../App';

// ECharts needs a canvas; the render tests check the page contract, not pixels.
vi.mock('echarts-for-react/lib/core', () => ({ default: () => <div data-testid="chart" /> }));

function mockFetch(overrides: Record<string, unknown> = {}, fail: string[] = []) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const name = String(url).split('/').pop()!.replace('.json', '');
    if (fail.includes(name)) return { ok: false, status: 500, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => ({ ...(FIXTURES[name] as object), ...(overrides[name] as object) }) };
  }));
}
const open = async (hash: string) => {
  window.location.hash = hash;
  render(<App />);
  await screen.findByText(/Simulated POC figure/);
};

beforeEach(() => {
  clearDatasetCache();
  localStorage.clear();
  mockFetch();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('screens render with fixture data', () => {
  it('Overview: tiles, as-of date, disclaimer, alerts and reorders', async () => {
    await open('#/');
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getAllByText(/as of 31 Dec 2025/).length).toBeGreaterThan(0);
    expect(await screen.findByText('Stock alerts')).toBeInTheDocument();
    expect(await screen.findByText('High-priority reorders')).toBeInTheDocument();
    expect(screen.getByText('Available quantity by unit')).toBeInTheDocument();
  });

  it('Overview: a material filter keeps the plant KPIs and says they are not filtered', async () => {
    await open('#/?group=FILTERS');
    expect(await screen.findByText(/not filtered by material type, group or criticality/)).toBeInTheDocument();
  });

  it('Overview: All plants shows the portfolio values, not a sum', async () => {
    await open('#/?plant=ALL');
    expect(await screen.findByText(/not a sum of plants/)).toBeInTheDocument();
  });

  it('KPI scorecard: every catalog KPI is a row', async () => {
    await open('#/kpis');
    expect(await screen.findByRole('heading', { name: 'KPI scorecard' })).toBeInTheDocument();
    expect(await screen.findByLabelText('KPI scorecard table')).toBeInTheDocument();
    expect(screen.getAllByText(/Definition of/).length).toBeGreaterThan(0);
  });

  it('Inventory health: drills from group to material list', async () => {
    await open('#/inventory');
    expect(await screen.findByText('Material groups')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Filters' }));
    expect(await screen.findByText(/Materials in Filters/)).toBeInTheDocument();
  });

  it('Inventory health: a filter that matches nothing shows the empty state', async () => {
    await open('#/inventory?group=LUBRICANTS&type=ZSPR');
    expect(await screen.findByText('No materials match the current filters')).toBeInTheDocument();
  });

  it('Material detail: stock, reorder recommendation and its charts', async () => {
    await open('#/inventory/M1');
    expect(await screen.findByText('Stock and classification')).toBeInTheDocument();
    expect(await screen.findByText('Below safety stock.')).toBeInTheDocument();
    expect(await screen.findByText(/Backtest: actual vs predicted/)).toBeInTheDocument();
    expect(await screen.findByText(/Forecast 2026 with band/)).toBeInTheDocument();
  });

  it('Replenishment: priority filter and shutdown flag', async () => {
    await open('#/replenishment');
    expect(await screen.findByText('Shutdown-linked SD0049')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Low' }));
    await waitFor(() => expect(screen.queryByText('Shutdown-linked SD0049')).not.toBeInTheDocument());
  });

  it('Replenishment: empty state when nothing matches', async () => {
    await open('#/replenishment?group=FILTERS&crit=ESSENTIAL');
    expect(await screen.findByText('No recommendations match')).toBeInTheDocument();
  });

  it('Daily consumption: unit chips, moving averages and summary', async () => {
    await open('#/consumption');
    expect(await screen.findByRole('heading', { name: 'Daily consumption' })).toBeInTheDocument();
    expect(await screen.findByText('Peak day')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'L' }));
    await waitFor(() => expect(screen.getByText(/Daily net consumption: All material groups of this unit \(L\)/)).toBeInTheDocument());
  });

  it('Demand forecast: 3 / 6 / 12-month selector changes the horizon totals', async () => {
    await open('#/forecast');
    expect(await screen.findByText(/Plant total, next 90 days \(3 months\)/)).toBeInTheDocument();
    expect((await screen.findByTestId('total-EA')).textContent).toContain('9,000 EA');
    fireEvent.click(screen.getByRole('button', { name: /12 months \(365 days\)/ }));
    expect(await screen.findByText(/Plant total, next 365 days \(12 months\)/)).toBeInTheDocument();
    expect(screen.getByTestId('total-EA').textContent).toContain('36,500 EA');
    expect(screen.getByTestId('total-L').textContent).toContain('3,650 L');
    expect(screen.getAllByText(/was not given the planned shutdown dates/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Backtest/).length).toBeGreaterThan(0);
  });

  it('Demand forecast: backtest tab is labelled as a backtest with the shutdown-day comparison', async () => {
    await open('#/forecast?tab=backtest');
    expect(await screen.findByText(/not forecasts of future days/)).toBeInTheDocument();
    expect(screen.getByText('Shutdown-day comparison (backtest)')).toBeInTheDocument();
    expect(screen.getByText('276.60')).toBeInTheDocument();
  });

  it('Demand forecast: when available is false it shows the reason and the backtest only', async () => {
    mockFetch({ forecast: { available: false, reason: 'Model not trained yet' } });
    await open('#/forecast');
    expect(await screen.findByText(/No forecast is available: Model not trained yet/)).toBeInTheDocument();
    expect(await screen.findByTestId('backtest')).toBeInTheDocument();
  });

  it('Plan vs actual: labelled value-based with INR totals', async () => {
    await open('#/plan');
    expect(await screen.findByText(/Value-based \(INR\)/)).toBeInTheDocument();
    expect((await screen.findAllByText('Plan value')).length).toBeGreaterThan(0);
    expect(screen.getByText('Plan, PO and GR value by month (INR)')).toBeInTheDocument();
  });
});

describe('states', () => {
  it('shows an error naming the schema mismatch instead of guessing', async () => {
    mockFetch({ manifest: { schemaVersion: 3 } });
    window.location.hash = '#/';
    render(<App />);
    expect(await screen.findByText(/schemaVersion 3/)).toBeInTheDocument();
    expect(screen.getByText(/expect schemaVersion 4/)).toBeInTheDocument();
  });

  it('shows a recoverable error when a large file fails to load', async () => {
    mockFetch({}, ['reorder']);
    window.location.hash = '#/replenishment';
    render(<App />);
    expect(await screen.findByText(/reorder.json could not be loaded/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Retry/ })).toBeInTheDocument();
  });
});

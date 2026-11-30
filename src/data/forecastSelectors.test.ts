import { describe, expect, it } from 'vitest';
import { horizonEnd, horizonMonths, monthlyTotals, plantDaySeries, shutdownDatesInHorizon, totalsBy, totalsByUom, totalsFor } from './forecastSelectors';
import { addDays, dailySeries, monthlyTotals as consMonthly, movingAverage, shutdownPeriods, summarise } from './consumptionSelectors';
import { backtestMonth, totalRatio, wape } from './backtestSelectors';
import { EMPTY_FILTERS } from './filters';
import type { Forecast, ForecastHoldout } from './types';

const t = (materialId: string, uom: string, days: number, predicted: number, group = 'G1', type = 'ZSPR') => ({ seriesId: `${materialId}|P`, materialId, plantId: 'P', materialGroup: group, materialType: type, uom, days, predicted });
const fc = {
  available: true, reason: null, kind: 'forecast', granularity: 'day', forecastFrom: '2026-01-01', forecastTo: '2026-12-31', predictionLength: 365,
  horizons: [{ label: '3 months', days: 90 }, { label: '6 months', days: 180 }, { label: '12 months', days: 365 }],
  plannedShutdownDays: [{ plantId: 'P', date: '2026-03-20', shutdownId: 'SD1' }, { plantId: 'P', date: '2026-03-21', shutdownId: 'SD1' }, { plantId: 'P', date: '2026-09-16', shutdownId: 'SD2' }],
  totals: [t('A', 'EA', 90, 100), t('B', 'EA', 90, 50), t('C', 'SET', 90, 7, 'G2'), t('A', 'EA', 180, 210), t('B', 'EA', 365, 999)],
  byPlantDay: [
    { plantId: 'P', uom: 'EA', date: '2026-01-01', dayAhead: 1, predicted: 5 },
    { plantId: 'P', uom: 'EA', date: '2026-04-01', dayAhead: 91, predicted: 6 },
    { plantId: 'P', uom: 'SET', date: '2026-01-02', dayAhead: 2, predicted: 1 },
  ],
  byPlantMonth: [
    { plantId: 'P', uom: 'EA', month: '2026-03', predicted: 31, days: 31 },
    { plantId: 'P', uom: 'EA', month: '2026-04', predicted: 30, days: 30 },
    { plantId: 'P', uom: 'EA', month: '2026-07', predicted: 10, days: 31 },
  ],
  rows: [],
} as unknown as Forecast;

describe('forecast horizons', () => {
  it('picks the totals rows of the selected horizon, not a day times a number', () => {
    expect(totalsFor(fc, 90, EMPTY_FILTERS)).toHaveLength(3);
    expect(totalsFor(fc, 180, EMPTY_FILTERS)).toHaveLength(1);
    expect(totalsFor(fc, 365, EMPTY_FILTERS)[0].predicted).toBe(999);
  });
  it('sums per unit and never across units', () => {
    expect(totalsByUom(totalsFor(fc, 90, EMPTY_FILTERS))).toEqual({ EA: 150, SET: 7 });
  });
  it('sums group and type from the totals rows', () => {
    expect(totalsBy(totalsFor(fc, 90, EMPTY_FILTERS), 'materialGroup')).toEqual([
      { key: 'G1', uom: 'EA', materials: 2, predicted: 150 },
      { key: 'G2', uom: 'SET', materials: 1, predicted: 7 },
    ]);
  });
  it('filters by group', () => expect(totalsFor(fc, 90, { ...EMPTY_FILTERS, group: 'G2' })).toHaveLength(1));
  it('limits the daily plant series to the horizon and unit', () => {
    expect(plantDaySeries(fc, 'EA', 90, EMPTY_FILTERS)).toEqual([{ date: '2026-01-01', value: 5 }]);
    expect(plantDaySeries(fc, 'EA', 180, EMPTY_FILTERS)).toHaveLength(2);
  });
  it('computes the horizon end and months', () => {
    expect(horizonEnd('2026-01-01', 90)).toBe('2026-03-31');
    expect(horizonEnd('2026-01-01', 365)).toBe('2026-12-31');
    expect([90, 180, 365].map(horizonMonths)).toEqual([3, 6, 12]);
  });
  it('counts shutdown days inside the horizon', () => {
    expect(shutdownDatesInHorizon(fc, 90)).toEqual(['2026-03-20', '2026-03-21']);
    expect(shutdownDatesInHorizon(fc, 365)).toHaveLength(3);
  });
  it('flags a month cut by the horizon as partial', () => {
    const m = monthlyTotals(fc, 'EA', 100, EMPTY_FILTERS);
    expect(m.map((x) => x.month)).toEqual(['2026-03', '2026-04']);
    expect(m[0].partial).toBe(false);
    expect(m[1]).toMatchObject({ partial: true, daysInHorizon: 10, days: 30 });
  });
});

describe('daily consumption selectors', () => {
  const rows = [
    { date: '2025-01-01', plantId: 'P', materialId: 'A', materialGroup: 'G', materialType: 'ZSPR', uom: 'EA', netConsumption: 10 },
    { date: '2025-01-01', plantId: 'P', materialId: 'B', materialGroup: 'G', materialType: 'ZSPR', uom: 'EA', netConsumption: 5 },
    { date: '2025-01-02', plantId: 'P', materialId: 'A', materialGroup: 'G', materialType: 'ZSPR', uom: 'EA', netConsumption: 0 },
    { date: '2025-02-01', plantId: 'P', materialId: 'A', materialGroup: 'G', materialType: 'ZSPR', uom: 'EA', netConsumption: 3 },
  ];
  it('sums days and groups months', () => {
    const d = dailySeries(rows);
    expect(d[0]).toEqual({ date: '2025-01-01', value: 15 });
    expect(consMonthly(d)).toEqual([{ month: '2025-01', value: 15, days: 2 }, { month: '2025-02', value: 3, days: 1 }]);
  });
  it('moving average is null until the window is full', () => {
    expect(movingAverage([{ date: 'a', value: 2 }, { date: 'b', value: 4 }, { date: 'c', value: 6 }], 2)).toEqual([null, 3, 5]);
  });
  it('summarises a range', () => expect(summarise(dailySeries(rows))).toMatchObject({ total: 18, days: 3, peak: { date: '2025-01-01', value: 15 } }));
  it('groups consecutive shutdown days into periods', () => {
    expect(shutdownPeriods(fc.plannedShutdownDays)).toEqual([{ from: '2026-03-20', to: '2026-03-21', id: 'SD1' }, { from: '2026-09-16', to: '2026-09-16', id: 'SD2' }]);
  });
  it('adds days across month ends', () => expect(addDays('2025-12-31', 1)).toBe('2026-01-01'));
});

describe('backtest selectors', () => {
  it('wape and total ratio', () => {
    const p = [{ actual: 100, predicted: 90 }, { actual: 100, predicted: 120 }];
    expect(wape(p)).toBeCloseTo(0.15);
    expect(totalRatio(p)).toBeCloseTo(1.05);
    expect(wape([{ actual: 0, predicted: 1 }])).toBeNull();
  });
  it('filters monthly backtest rows by unit', () => {
    const h = { byPlantMonth: [{ plantId: 'P', uom: 'EA', month: '2025-02', actual: 1, predicted: 2 }, { plantId: 'P', uom: 'L', month: '2025-01', actual: 1, predicted: 2 }] } as unknown as ForecastHoldout;
    expect(backtestMonth(h, 'EA', EMPTY_FILTERS)).toEqual([{ month: '2025-02', actual: 1, predicted: 2 }]);
  });
});

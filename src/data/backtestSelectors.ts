import type { BacktestSeriesRow, ForecastHoldout, Uom } from './types';
import { matchesPlant, type Filters } from './filters';

export interface ActualPredicted {
  date: string;
  actual: number;
  predicted: number;
}

export function backtestDay(h: ForecastHoldout, uom: Uom, f: Filters): ActualPredicted[] {
  return h.byPlantDay
    .filter((r) => r.uom === uom && matchesPlant(r.plantId, f))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => ({ date: r.date, actual: r.actual, predicted: r.predicted }));
}

export function backtestMonth(h: ForecastHoldout, uom: Uom, f: Filters): { month: string; actual: number; predicted: number }[] {
  return h.byPlantMonth
    .filter((r) => r.uom === uom && matchesPlant(r.plantId, f))
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((r) => ({ month: r.month, actual: r.actual, predicted: r.predicted }));
}

export function backtestMaterial(h: ForecastHoldout, materialId: string): BacktestSeriesRow[] {
  return h.series.filter((r) => r.materialId === materialId).sort((a, b) => a.date.localeCompare(b.date));
}

/** Weighted absolute percentage error: sum|a-p| / sum|a|. */
export function wape(points: { actual: number; predicted: number }[]): number | null {
  let err = 0;
  let act = 0;
  for (const p of points) {
    err += Math.abs(p.actual - p.predicted);
    act += Math.abs(p.actual);
  }
  return act === 0 ? null : err / act;
}

/** Predicted total as a share of the actual total (e.g. 0.924). */
export function totalRatio(points: { actual: number; predicted: number }[]): number | null {
  let a = 0;
  let p = 0;
  for (const x of points) {
    a += x.actual;
    p += x.predicted;
  }
  return a === 0 ? null : p / a;
}

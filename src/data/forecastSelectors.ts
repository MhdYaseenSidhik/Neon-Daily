import type { Forecast, ForecastRow, Uom } from './types';
import { matchesPlant, type Filters } from './filters';
import { addDays } from './consumptionSelectors';

export type Totals = Forecast['totals'];

export function horizonEnd(forecastFrom: string, days: number): string {
  return addDays(forecastFrom, days - 1);
}

/** Totals rows for one horizon, filtered. These are the published sums for dayAhead 1..days. */
export function totalsFor(f: Forecast, days: number, flt: Filters, extra?: { materialId?: string }): Totals {
  return f.totals.filter(
    (t) =>
      t.days === days &&
      matchesPlant(t.plantId, flt) &&
      (!flt.type || t.materialType === flt.type) &&
      (!flt.group || t.materialGroup === flt.group) &&
      (!extra?.materialId || t.materialId === extra.materialId),
  );
}

export type SumByUom = Record<string, number>;

/** Plant total per unit: the sum of the totals rows of each unit. Units are never added together. */
export function totalsByUom(rows: Totals): SumByUom {
  const out: SumByUom = {};
  for (const t of rows) out[t.uom] = (out[t.uom] ?? 0) + t.predicted;
  return out;
}

export interface GroupTotal {
  key: string;
  uom: Uom;
  materials: number;
  predicted: number;
}

/** Sum the totals rows of each group (or type). A group has one unit; a type is split per unit. */
export function totalsBy(rows: Totals, by: 'materialGroup' | 'materialType'): GroupTotal[] {
  const map = new Map<string, GroupTotal>();
  for (const t of rows) {
    const id = `${t[by]}|${t.uom}`;
    const g = map.get(id) ?? { key: t[by], uom: t.uom, materials: 0, predicted: 0 };
    g.materials += 1;
    g.predicted += t.predicted;
    map.set(id, g);
  }
  return [...map.values()].sort((a, b) => a.uom.localeCompare(b.uom) || b.predicted - a.predicted);
}

export interface DayValue {
  date: string;
  value: number;
}

/** Plant daily forecast for one unit up to the horizon. */
export function plantDaySeries(f: Forecast, uom: Uom, days: number, flt: Filters): DayValue[] {
  return f.byPlantDay
    .filter((r) => r.uom === uom && r.dayAhead <= days && matchesPlant(r.plantId, flt))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => ({ date: r.date, value: r.predicted }));
}

export interface BandPoint {
  date: string;
  predicted: number;
  lower: number | null;
  upper: number | null;
}

/** Daily forecast of one material with its lower-upper band. */
export function materialSeries(f: Forecast, materialId: string, days: number): BandPoint[] {
  return f.rows
    .filter((r: ForecastRow) => r.materialId === materialId && r.dayAhead <= days)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => ({ date: r.date, predicted: r.predicted, lower: r.lower, upper: r.upper }));
}

export interface MonthTotal {
  month: string;
  uom: Uom;
  predicted: number;
  days: number;
  /** forecast days of this month that fall inside the horizon */
  daysInHorizon: number;
  partial: boolean;
}

/** byPlantMonth rows for months the horizon touches; a month the horizon cuts is flagged partial. */
export function monthlyTotals(f: Forecast, uom: Uom, days: number, flt: Filters): MonthTotal[] {
  if (!f.forecastFrom) return [];
  const end = horizonEnd(f.forecastFrom, days);
  const out: MonthTotal[] = [];
  for (const r of f.byPlantMonth) {
    if (r.uom !== uom || !matchesPlant(r.plantId, flt)) continue;
    const start = `${r.month}-01`;
    if (start > end) continue;
    const monthEnd = `${r.month}-${String(r.days).padStart(2, '0')}`;
    const effStart = start < f.forecastFrom ? f.forecastFrom : start;
    const effEnd = monthEnd < end ? monthEnd : end;
    const daysInHorizon = Math.round((Date.parse(effEnd) - Date.parse(effStart)) / 86400000) + 1;
    out.push({ month: r.month, uom: r.uom, predicted: r.predicted, days: r.days, daysInHorizon, partial: daysInHorizon < r.days });
  }
  return out.sort((a, b) => a.month.localeCompare(b.month));
}

export function shutdownDatesInHorizon(f: Forecast, days: number): string[] {
  if (!f.forecastFrom) return [];
  const end = horizonEnd(f.forecastFrom, days);
  return f.plannedShutdownDays.filter((d) => d.date <= end).map((d) => d.date);
}

export function horizonMonths(days: number): number {
  return Math.round(days / 30.4167);
}

export function forecastUnits(f: Forecast): Uom[] {
  const order = ['EA', 'SET', 'L'];
  return [...new Set(f.byPlantDay.map((r) => r.uom))].sort((a, b) => (order.indexOf(a) + 1 || 9) - (order.indexOf(b) + 1 || 9));
}

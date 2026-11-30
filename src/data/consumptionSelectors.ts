import type { ConsumptionRow, Uom } from './types';
import { matchesPlant, type Filters } from './filters';

export interface DayPoint {
  date: string;
  value: number;
}

export interface ConsumptionScope {
  uom: Uom;
  group?: string;
  materialId?: string;
}

export function filterConsumption(rows: ConsumptionRow[], f: Filters, scope: ConsumptionScope): ConsumptionRow[] {
  return rows.filter(
    (r) =>
      r.uom === scope.uom &&
      matchesPlant(r.plantId, f) &&
      (!f.type || r.materialType === f.type) &&
      (!scope.group || r.materialGroup === scope.group) &&
      (!f.group || r.materialGroup === f.group) &&
      (!scope.materialId || r.materialId === scope.materialId),
  );
}

/** Daily sum for one unit, ascending by date. Only rows of the same unit are ever added. */
export function dailySeries(rows: ConsumptionRow[]): DayPoint[] {
  const map = new Map<string, number>();
  for (const r of rows) map.set(r.date, (map.get(r.date) ?? 0) + r.netConsumption);
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([date, value]) => ({ date, value }));
}

/** Trailing moving average over `window` days; null until the window is full. */
export function movingAverage(points: DayPoint[], window: number): (number | null)[] {
  const out: (number | null)[] = [];
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    sum += points[i].value;
    if (i >= window) sum -= points[i - window].value;
    out.push(i >= window - 1 ? sum / window : null);
  }
  return out;
}

export function monthlyTotals(points: DayPoint[]): { month: string; value: number; days: number }[] {
  const map = new Map<string, { value: number; days: number }>();
  for (const p of points) {
    const m = p.date.slice(0, 7);
    const cur = map.get(m) ?? { value: 0, days: 0 };
    cur.value += p.value;
    cur.days += 1;
    map.set(m, cur);
  }
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([month, v]) => ({ month, ...v }));
}

export function inRange<T extends { date: string }>(points: T[], from: string, to: string): T[] {
  return points.filter((p) => (!from || p.date >= from) && (!to || p.date <= to));
}

export function addDays(date: string, delta: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export interface RangeSummary {
  total: number;
  avgPerDay: number;
  peak: DayPoint | null;
  days: number;
}

export function summarise(points: DayPoint[]): RangeSummary {
  let total = 0;
  let peak: DayPoint | null = null;
  for (const p of points) {
    total += p.value;
    if (!peak || p.value > peak.value) peak = p;
  }
  return { total, avgPerDay: points.length ? total / points.length : 0, peak, days: points.length };
}

/** Consecutive dates grouped into [from, to] periods, labelled by shutdown id (for shading). */
export function shutdownPeriods(days: { date: string; shutdownId: string }[]): { from: string; to: string; id: string }[] {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const out: { from: string; to: string; id: string }[] = [];
  for (const d of sorted) {
    const last = out[out.length - 1];
    if (last && last.id === d.shutdownId && addDays(last.to, 1) === d.date) last.to = d.date;
    else out.push({ from: d.date, to: d.date, id: d.shutdownId });
  }
  return out;
}

export function unitsOf(rows: { uom: Uom }[]): Uom[] {
  const order = ['EA', 'SET', 'L'];
  return [...new Set(rows.map((r) => r.uom))].sort((a, b) => (order.indexOf(a) + 1 || 9) - (order.indexOf(b) + 1 || 9));
}

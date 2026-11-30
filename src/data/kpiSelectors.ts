import { ALL_PLANTS, type Direction, type KpiCatalogItem, type KpiRow } from './types';
import { hasMaterialFilter, type Filters } from './filters';

/** All plants uses the ALL_PLANTS rows as published; never a sum of plants. */
export function kpiPlantId(f: Filters): string {
  return f.plant ? f.plant : ALL_PLANTS;
}

export interface SeriesPoint {
  month: string;
  value: number;
}

export function kpiSeries(rows: KpiRow[], plantId: string, code: string): SeriesPoint[] {
  return rows
    .filter((r) => r.plantId === plantId && r.kpiCode === code)
    .map((r) => ({ month: r.month, value: r.value }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
}

export interface KpiChange {
  month: string;
  value: number | null;
  prior: number | null;
  priorYear: number | null;
  deltaPrior: number | null;
  deltaPriorPct: number | null;
  deltaYear: number | null;
  deltaYearPct: number | null;
}

const at = (s: SeriesPoint[], m: string): number | null => s.find((p) => p.month === m)?.value ?? null;
const diff = (a: number | null, b: number | null) => (a == null || b == null ? null : a - b);
const pct = (a: number | null, b: number | null) => (a == null || b == null || b === 0 ? null : ((a - b) / Math.abs(b)) * 100);

/** Latest (or chosen) month with change versus the prior month and the same month last year. */
export function kpiChange(series: SeriesPoint[], month?: string): KpiChange {
  const m = month ?? series[series.length - 1]?.month ?? '';
  const value = at(series, m);
  const prior = at(series, addMonths(m, -1));
  const priorYear = at(series, addMonths(m, -12));
  return {
    month: m,
    value,
    prior,
    priorYear,
    deltaPrior: diff(value, prior),
    deltaPriorPct: pct(value, prior),
    deltaYear: diff(value, priorYear),
    deltaYearPct: pct(value, priorYear),
  };
}

export type Tone = 'good' | 'bad' | 'neutral';

/** Colour a change against catalog.direction. Neutral is never good or bad; zero change is neutral. */
export function deltaTone(direction: Direction, delta: number | null): Tone {
  if (delta == null || delta === 0 || direction === 'neutral') return 'neutral';
  if (direction === 'lower_is_better') return delta < 0 ? 'good' : 'bad';
  return delta > 0 ? 'good' : 'bad';
}

export function catalogByCode(catalog: KpiCatalogItem[]): Map<string, KpiCatalogItem> {
  return new Map(catalog.map((c) => [c.code, c]));
}

export function latestKpiMonth(rows: KpiRow[]): string {
  let m = '';
  for (const r of rows) if (r.month > m) m = r.month;
  return m;
}

export function kpiMonths(rows: KpiRow[]): string[] {
  return [...new Set(rows.map((r) => r.month))].sort();
}

/** The month range filter bounds the KPI month: the latest month inside it. */
export function kpiMonthInRange(months: string[], f: Filters): string {
  const inRange = months.filter((m) => (!f.from || m >= f.from) && (!f.to || m <= f.to));
  return inRange[inRange.length - 1] ?? months[months.length - 1] ?? '';
}

/** KPIs are per plant only: a material filter must not change them, and the UI must say so. */
export function kpiNotFilteredNote(f: Filters): string | null {
  return hasMaterialFilter(f)
    ? 'KPIs are published per plant and are not filtered by material type, group or criticality.'
    : null;
}

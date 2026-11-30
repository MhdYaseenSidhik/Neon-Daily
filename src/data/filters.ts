import type { MaterialRow } from './types';

/** Global filters. Empty string = no filter ("All plants" for plant). */
export interface Filters {
  plant: string;
  type: string;
  group: string;
  crit: string;
  from: string; // YYYY-MM
  to: string; // YYYY-MM
}

export const EMPTY_FILTERS: Filters = { plant: '', type: '', group: '', crit: '', from: '', to: '' };
export const FILTER_KEYS = ['plant', 'type', 'group', 'crit', 'from', 'to'] as const;

/** This dashboard is Plant 1: with no `plant` in the URL the view is HZL_DEMO_01; `plant=ALL` is All plants. */
export const DEFAULT_PLANT = 'HZL_DEMO_01';
export const ALL_PLANTS_PARAM = 'ALL';

export function filtersFromSearch(search: string): Filters {
  const p = new URLSearchParams(search);
  const f = { ...EMPTY_FILTERS };
  for (const k of FILTER_KEYS) f[k] = p.get(k) ?? '';
  const plant = p.get('plant');
  f.plant = plant === null ? DEFAULT_PLANT : plant === ALL_PLANTS_PARAM ? '' : plant;
  return f;
}

export function filtersToSearch(f: Filters, extra: Record<string, string> = {}): string {
  const p = new URLSearchParams();
  for (const k of FILTER_KEYS) if (f[k] && k !== 'plant') p.set(k, f[k]);
  if (f.plant === '') p.set('plant', ALL_PLANTS_PARAM);
  else if (f.plant !== DEFAULT_PLANT) p.set('plant', f.plant);
  for (const [k, v] of Object.entries(extra)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
}

export function hasMaterialFilter(f: Filters): boolean {
  return Boolean(f.type || f.group || f.crit);
}

/** Real-plant files: All plants (empty) matches every plant row. */
export function matchesPlant(plantId: string, f: Filters): boolean {
  return !f.plant || f.plant === plantId;
}

export function matchesMonth(month: string, f: Filters): boolean {
  if (f.from && month < f.from) return false;
  if (f.to && month > f.to) return false;
  return true;
}

export function matchesMaterialDims(
  r: { materialGroup: string; materialType: string; criticality?: string },
  f: Filters,
): boolean {
  if (f.group && r.materialGroup !== f.group) return false;
  if (f.type && r.materialType !== f.type) return false;
  if (f.crit && r.criticality !== f.crit) return false;
  return true;
}

/** Material ids that pass the criticality filter (criticality exists only on materials / reorder). null = no restriction. */
export function criticalityIds(materials: MaterialRow[], f: Filters): Set<string> | null {
  if (!f.crit) return null;
  return new Set(materials.filter((m) => m.criticality === f.crit).map((m) => m.materialId));
}

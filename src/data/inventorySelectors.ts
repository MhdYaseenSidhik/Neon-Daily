import type { InventorySummaryRow, MaterialRow, ReorderRow, Uom } from './types';
import { matchesMaterialDims, matchesPlant, type Filters } from './filters';

export type BreakdownKey = 'materialType' | 'movementClass' | 'inventoryStatus' | 'criticality' | 'abcClass' | 'materialGroup';

export const filterSummary = (rows: InventorySummaryRow[], f: Filters) =>
  rows.filter((r) => matchesPlant(r.plantId, f) && matchesMaterialDims(r, f));

export const filterMaterials = (rows: MaterialRow[], f: Filters) =>
  rows.filter((r) => matchesPlant(r.plantId, f) && matchesMaterialDims(r, f));

export const filterReorder = (rows: ReorderRow[], f: Filters) =>
  rows.filter((r) => matchesPlant(r.plantId, f) && matchesMaterialDims(r, f));

/** Quantity per unit: units are never added together. */
export type QtyByUom = Record<string, number>;

export function addQty(into: QtyByUom, uom: Uom, qty: number): void {
  into[uom] = (into[uom] ?? 0) + qty;
}

export interface BreakdownRow {
  key: string;
  materials: number;
  qtyByUom: QtyByUom;
  valueInr: number;
}

/** Count, quantity per unit and value for one dimension of inventory_summary. */
export function breakdown(rows: InventorySummaryRow[], by: BreakdownKey): BreakdownRow[] {
  const map = new Map<string, BreakdownRow>();
  for (const r of rows) {
    const key = r[by];
    const row = map.get(key) ?? { key, materials: 0, qtyByUom: {}, valueInr: 0 };
    row.materials += r.materials;
    addQty(row.qtyByUom, r.uom, r.availableQty);
    row.valueInr += r.valueInr;
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => b.materials - a.materials || a.key.localeCompare(b.key));
}

export interface GroupRow {
  group: string;
  uom: Uom;
  materials: number;
  availableQty: number;
  valueInr: number;
  minDaysOnHand: number | null;
  maxDaysOnHand: number | null;
}

/** Plant -> material group level: one row per group, its quantity in the group's own unit. */
export function groupRows(summary: InventorySummaryRow[], materials: MaterialRow[]): GroupRow[] {
  const map = new Map<string, GroupRow>();
  for (const r of summary) {
    const g = map.get(r.materialGroup) ?? {
      group: r.materialGroup,
      uom: r.uom,
      materials: 0,
      availableQty: 0,
      valueInr: 0,
      minDaysOnHand: null,
      maxDaysOnHand: null,
    };
    g.materials += r.materials;
    g.availableQty += r.availableQty;
    g.valueInr += r.valueInr;
    map.set(r.materialGroup, g);
  }
  for (const m of materials) {
    const g = map.get(m.materialGroup);
    if (!g || m.daysOnHand == null) continue;
    g.minDaysOnHand = g.minDaysOnHand == null ? m.daysOnHand : Math.min(g.minDaysOnHand, m.daysOnHand);
    g.maxDaysOnHand = g.maxDaysOnHand == null ? m.daysOnHand : Math.max(g.maxDaysOnHand, m.daysOnHand);
  }
  return [...map.values()].sort((a, b) => b.valueInr - a.valueInr);
}

export function qtyByUom(rows: { uom: Uom; availableQty: number }[]): QtyByUom {
  const out: QtyByUom = {};
  for (const r of rows) addQty(out, r.uom, r.availableQty);
  return out;
}

export function statusCounts(rows: MaterialRow[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) out[r.inventoryStatus] = (out[r.inventoryStatus] ?? 0) + 1;
  return out;
}

const CRIT_ORDER: Record<string, number> = { VITAL: 0, ESSENTIAL: 1, DESIRABLE: 2 };
const STATUS_ORDER: Record<string, number> = { CRITICAL_SHORTAGE: 0, UNDERSTOCK: 1 };

/** Materials in shortage or understock, most critical first. */
export function stockAlerts(rows: MaterialRow[], limit = 8): MaterialRow[] {
  return rows
    .filter((r) => r.inventoryStatus in STATUS_ORDER)
    .sort(
      (a, b) =>
        STATUS_ORDER[a.inventoryStatus] - STATUS_ORDER[b.inventoryStatus] ||
        (CRIT_ORDER[a.criticality] ?? 9) - (CRIT_ORDER[b.criticality] ?? 9) ||
        a.materialId.localeCompare(b.materialId),
    )
    .slice(0, limit);
}

const PRIORITY_ORDER: Record<string, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };

export function sortReorder(rows: ReorderRow[]): ReorderRow[] {
  return [...rows].sort(
    (a, b) =>
      (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9) ||
      a.recommendedPrDate.localeCompare(b.recommendedPrDate) ||
      b.estimatedValueInr - a.estimatedValueInr,
  );
}

export function highPriorityReorders(rows: ReorderRow[], limit = 8): ReorderRow[] {
  return sortReorder(rows.filter((r) => r.priority === 'HIGH')).slice(0, limit);
}

export interface ReorderTotals {
  byPriority: Record<string, number>;
  qtyByUom: QtyByUom;
  valueInr: number;
  shutdownLinked: number;
}

export function reorderTotals(rows: ReorderRow[]): ReorderTotals {
  const t: ReorderTotals = { byPriority: {}, qtyByUom: {}, valueInr: 0, shutdownLinked: 0 };
  for (const r of rows) {
    t.byPriority[r.priority] = (t.byPriority[r.priority] ?? 0) + 1;
    addQty(t.qtyByUom, r.uom, r.recommendedQty);
    t.valueInr += r.estimatedValueInr;
    if (r.shutdownId) t.shutdownLinked += 1;
  }
  return t;
}

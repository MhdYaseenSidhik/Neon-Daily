import { describe, expect, it } from 'vitest';
import { breakdown, groupRows, highPriorityReorders, qtyByUom, reorderTotals, sortReorder, stockAlerts } from './inventorySelectors';
import { filterPlan, planByGroup, planByMonth, planTotal } from './planSelectors';
import { EMPTY_FILTERS } from './filters';
import type { InventorySummaryRow, MaterialRow, PlanRow, ReorderRow } from './types';

const s = (o: Partial<InventorySummaryRow>): InventorySummaryRow => ({ plantId: 'P', materialGroup: 'G1', materialType: 'ZSPR', uom: 'EA', criticality: 'VITAL', movementClass: 'ACTIVE', inventoryStatus: 'NORMAL', abcClass: 'A', materials: 1, availableQty: 10, valueInr: 100, ...o });
const m = (o: Partial<MaterialRow>): MaterialRow => ({ materialId: 'M', plantId: 'P', description: 'd', materialGroup: 'G1', materialType: 'ZSPR', uom: 'EA', criticality: 'VITAL', abcClass: 'A', xyzClass: 'X', movementClass: 'ACTIVE', inventoryStatus: 'NORMAL', availableQty: 1, valueInr: 1, daysOnHand: 10, daysSinceLastConsumption: 1, safetyStockQty: 1, reorderPointQty: 1, maxStockQty: 1, trailing12mDemandQty: 1, ...o });
const r = (o: Partial<ReorderRow>): ReorderRow => ({ recommendationId: 'R', materialId: 'M', plantId: 'P', materialGroup: 'G1', materialType: 'ZSPR', uom: 'EA', criticality: 'VITAL', priority: 'HIGH', recommendedPrDate: '2025-12-31', recommendedQty: 5, estimatedValueInr: 50, availableQty: 0, openPrQty: 0, openPoQty: 0, safetyStockQty: 0, reorderPointQty: 0, reason: '', shutdownId: null, ...o });

describe('inventory breakdown', () => {
  it('counts materials and keeps quantity per unit, never summing units', () => {
    const rows = [s({ uom: 'EA', availableQty: 10, materials: 2 }), s({ uom: 'SET', availableQty: 4, materialGroup: 'G2' }), s({ uom: 'EA', availableQty: 6, criticality: 'ESSENTIAL' })];
    const b = breakdown(rows, 'materialType');
    expect(b).toHaveLength(1);
    expect(b[0].materials).toBe(4);
    expect(b[0].qtyByUom).toEqual({ EA: 16, SET: 4 });
  });
  it('group rows carry the group unit and the days-on-hand range', () => {
    const g = groupRows([s({ availableQty: 10 }), s({ availableQty: 5, abcClass: 'B' })], [m({ daysOnHand: 5 }), m({ daysOnHand: 20 })]);
    expect(g[0]).toMatchObject({ group: 'G1', uom: 'EA', availableQty: 15, minDaysOnHand: 5, maxDaysOnHand: 20 });
  });
  it('qtyByUom keeps units apart', () => expect(qtyByUom([{ uom: 'L', availableQty: 2 }, { uom: 'L', availableQty: 3 }, { uom: 'EA', availableQty: 1 }])).toEqual({ L: 5, EA: 1 }));
});

describe('alerts and reorders', () => {
  it('lists shortage before understock and vital before desirable', () => {
    const a = stockAlerts([m({ materialId: 'a', inventoryStatus: 'UNDERSTOCK', criticality: 'DESIRABLE' }), m({ materialId: 'b', inventoryStatus: 'CRITICAL_SHORTAGE' }), m({ materialId: 'c', inventoryStatus: 'UNDERSTOCK', criticality: 'VITAL' }), m({ materialId: 'n' })]);
    expect(a.map((x) => x.materialId)).toEqual(['b', 'c', 'a']);
  });
  it('sorts reorders by priority, PR date then value', () => {
    const sorted = sortReorder([r({ recommendationId: '1', priority: 'LOW' }), r({ recommendationId: '2', priority: 'HIGH', recommendedPrDate: '2026-01-05' }), r({ recommendationId: '3', priority: 'HIGH', recommendedPrDate: '2026-01-01', estimatedValueInr: 1 })]);
    expect(sorted.map((x) => x.recommendationId)).toEqual(['3', '2', '1']);
  });
  it('high-priority list is limited and totals are per unit', () => {
    const rows = [r({ recommendationId: '1' }), r({ recommendationId: '2', uom: 'SET', recommendedQty: 3, shutdownId: 'SD1' }), r({ recommendationId: '3', priority: 'LOW' })];
    expect(highPriorityReorders(rows, 1)).toHaveLength(1);
    expect(reorderTotals(rows)).toEqual({ byPriority: { HIGH: 2, LOW: 1 }, qtyByUom: { EA: 10, SET: 3 }, valueInr: 150, shutdownLinked: 1 });
  });
});

describe('plan vs actual (value-based, INR)', () => {
  const p = (o: Partial<PlanRow>): PlanRow => ({ month: '2025-01', plantId: 'P', materialGroup: 'G1', materialType: 'ZSPR', shutdownDriven: false, planValueInr: 100, actualPoValueInr: 80, actualGrValueInr: 60, varianceInr: 20, variancePct: 20, ...o });
  it('sums values and derives variance % from the sums, not by averaging percentages', () => {
    const rows = [p({}), p({ month: '2025-02', planValueInr: 300, varianceInr: 30, variancePct: 10 })];
    expect(planTotal(rows)).toMatchObject({ planValueInr: 400, varianceInr: 50, variancePct: 12.5 });
    expect(planByMonth(rows).map((x) => x.key)).toEqual(['2025-01', '2025-02']);
    expect(planByGroup(rows)).toHaveLength(1);
  });
  it('filters by month range, group and shutdown', () => {
    const rows = [p({}), p({ month: '2025-03', shutdownDriven: true, materialGroup: 'G2' })];
    expect(filterPlan(rows, { ...EMPTY_FILTERS, from: '2025-02' })).toHaveLength(1);
    expect(filterPlan(rows, { ...EMPTY_FILTERS, group: 'G1' })).toHaveLength(1);
    expect(filterPlan(rows, EMPTY_FILTERS, true)).toHaveLength(1);
    expect(filterPlan(rows, { ...EMPTY_FILTERS, group: 'NOPE' })).toHaveLength(0);
  });
  it('a plan of zero has no variance %', () => expect(planTotal([p({ planValueInr: 0, varianceInr: 5 })]).variancePct).toBeNull());
});

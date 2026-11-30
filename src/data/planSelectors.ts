import type { PlanRow } from './types';
import { matchesMaterialDims, matchesMonth, matchesPlant, type Filters } from './filters';

export const filterPlan = (rows: PlanRow[], f: Filters, shutdownOnly = false) =>
  rows.filter(
    (r) =>
      matchesPlant(r.plantId, f) &&
      matchesMonth(r.month, f) &&
      matchesMaterialDims({ materialGroup: r.materialGroup, materialType: r.materialType }, f) &&
      (!shutdownOnly || r.shutdownDriven),
  );

export interface PlanAgg {
  key: string;
  planValueInr: number;
  actualPoValueInr: number;
  actualGrValueInr: number;
  varianceInr: number;
  /** varianceInr / planValueInr, as the source defines variance (plan minus PO); null when plan is 0 */
  variancePct: number | null;
}

function aggregate(rows: PlanRow[], keyOf: (r: PlanRow) => string): PlanAgg[] {
  const map = new Map<string, PlanAgg>();
  for (const r of rows) {
    const k = keyOf(r);
    const a = map.get(k) ?? { key: k, planValueInr: 0, actualPoValueInr: 0, actualGrValueInr: 0, varianceInr: 0, variancePct: null };
    a.planValueInr += r.planValueInr;
    a.actualPoValueInr += r.actualPoValueInr;
    a.actualGrValueInr += r.actualGrValueInr;
    a.varianceInr += r.varianceInr;
    map.set(k, a);
  }
  const out = [...map.values()];
  for (const a of out) a.variancePct = a.planValueInr === 0 ? null : (a.varianceInr / a.planValueInr) * 100;
  return out;
}

export const planByMonth = (rows: PlanRow[]) => aggregate(rows, (r) => r.month).sort((a, b) => a.key.localeCompare(b.key));
export const planByGroup = (rows: PlanRow[]) => aggregate(rows, (r) => r.materialGroup).sort((a, b) => b.planValueInr - a.planValueInr);
export const planByPlant = (rows: PlanRow[]) => aggregate(rows, (r) => r.plantId).sort((a, b) => b.planValueInr - a.planValueInr);

export function planTotal(rows: PlanRow[]): PlanAgg {
  return aggregate(rows, () => 'Total')[0] ?? { key: 'Total', planValueInr: 0, actualPoValueInr: 0, actualGrValueInr: 0, varianceInr: 0, variancePct: null };
}

import { describe, expect, it } from 'vitest';
import { addMonths, deltaTone, kpiChange, kpiMonthInRange, kpiNotFilteredNote, kpiPlantId, kpiSeries } from './kpiSelectors';
import { EMPTY_FILTERS, filtersFromSearch, filtersToSearch } from './filters';
import type { KpiRow } from './types';

const row = (month: string, plantId: string, value: number, kpiCode = 'X'): KpiRow => ({ month, plantId, kpiCode, value, scenario: 'S' });

describe('All plants rule', () => {
  it('uses the ALL_PLANTS rows, never a sum', () => {
    expect(kpiPlantId({ ...EMPTY_FILTERS, plant: '' })).toBe('ALL_PLANTS');
    expect(kpiPlantId({ ...EMPTY_FILTERS, plant: 'HZL_DEMO_01' })).toBe('HZL_DEMO_01');
    const rows = [row('2025-12', 'HZL_DEMO_01', 10), row('2025-12', 'ALL_PLANTS', 25)];
    expect(kpiSeries(rows, 'ALL_PLANTS', 'X')).toEqual([{ month: '2025-12', value: 25 }]);
  });
  it('defaults the dashboard to Plant 1 and maps plant=ALL to All plants', () => {
    expect(filtersFromSearch('').plant).toBe('HZL_DEMO_01');
    expect(filtersFromSearch('?plant=ALL').plant).toBe('');
    expect(filtersToSearch({ ...EMPTY_FILTERS, plant: '' })).toBe('?plant=ALL');
    expect(filtersToSearch({ ...EMPTY_FILTERS, plant: 'HZL_DEMO_01', group: 'FILTERS' })).toBe('?group=FILTERS');
  });
});

describe('direction colouring', () => {
  it('lower_is_better: a fall is good', () => {
    expect(deltaTone('lower_is_better', -1)).toBe('good');
    expect(deltaTone('lower_is_better', 1)).toBe('bad');
  });
  it('higher_is_better: a rise is good', () => {
    expect(deltaTone('higher_is_better', 1)).toBe('good');
    expect(deltaTone('higher_is_better', -1)).toBe('bad');
  });
  it('neutral is never green or red; zero and missing are neutral', () => {
    expect(deltaTone('neutral', 5)).toBe('neutral');
    expect(deltaTone('neutral', -5)).toBe('neutral');
    expect(deltaTone('higher_is_better', 0)).toBe('neutral');
    expect(deltaTone('higher_is_better', null)).toBe('neutral');
  });
});

describe('change versus prior month and last year', () => {
  const s = [row('2024-12', 'P', 80), row('2025-11', 'P', 90), row('2025-12', 'P', 99)].map((r) => ({ month: r.month, value: r.value }));
  it('computes both deltas', () => {
    const c = kpiChange(s);
    expect(c.month).toBe('2025-12');
    expect(c.deltaPrior).toBe(9);
    expect(c.deltaPriorPct).toBeCloseTo(10);
    expect(c.priorYear).toBe(80);
    expect(c.deltaYearPct).toBeCloseTo(23.75);
  });
  it('is null when the comparison month is missing', () => expect(kpiChange(s, '2024-12').deltaPrior).toBeNull());
  it('adds months across years', () => {
    expect(addMonths('2025-01', -1)).toBe('2024-12');
    expect(addMonths('2025-12', -12)).toBe('2024-12');
  });
  it('the month range picks the latest month inside it', () => expect(kpiMonthInRange(['2025-10', '2025-11', '2025-12'], { ...EMPTY_FILTERS, to: '2025-11' })).toBe('2025-11'));
});

describe('material filters do not change KPIs', () => {
  it('says so plainly when type, group or criticality is set', () => {
    expect(kpiNotFilteredNote({ ...EMPTY_FILTERS, group: 'FILTERS' })).toMatch(/not filtered/);
    expect(kpiNotFilteredNote(EMPTY_FILTERS)).toBeNull();
  });
});

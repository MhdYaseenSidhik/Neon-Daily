import { describe, expect, it } from 'vitest';
import { formatInr, formatInrFull, formatKpi, formatPct, formatQty, formatRatioPct } from './format';

describe('INR formatting (lakh / crore)', () => {
  it('uses Cr from one crore', () => expect(formatInr(12_500_000)).toBe('₹1.25 Cr'));
  it('uses L from one lakh', () => expect(formatInr(430_000)).toBe('₹4.30 L'));
  it('keeps Indian grouping below a lakh', () => expect(formatInr(98_765)).toBe('₹98,765'));
  it('handles negatives and nulls', () => {
    expect(formatInr(-250_000)).toBe('-₹2.50 L');
    expect(formatInr(null)).toBe('–');
  });
  it('gives the full value for tooltips', () => expect(formatInrFull(4_767_976_378.26)).toBe('₹4,76,79,76,378.26'));
});

describe('quantities and percentages', () => {
  it('shows the unit', () => expect(formatQty(1402043.169, 'EA')).toBe('14,02,043 EA'));
  it('percentages have one decimal', () => {
    expect(formatPct(12.34)).toBe('12.3%');
    expect(formatRatioPct(0.0554)).toBe('5.5%');
  });
  it('formats a KPI by its catalog unit', () => {
    expect(formatKpi(43.62, 'DAYS')).toBe('43.6 d');
    expect(formatKpi(7.464, 'RATIO')).toBe('7.46');
    expect(formatKpi(12_500_000, 'INR')).toBe('₹1.25 Cr');
  });
});

describe('titleCase and mixed-unit note', () => {
  it('keeps ZSPR / ZSPN upper case and title-cases other codes', async () => {
    const { titleCase, MIXED_UNIT_QTY_NOTE } = await import('./format');
    expect(titleCase('ZSPR')).toBe('ZSPR');
    expect(titleCase('ZSPN')).toBe('ZSPN');
    expect(titleCase('CRITICAL_SHORTAGE')).toBe('Critical Shortage');
    expect(MIXED_UNIT_QTY_NOTE).toMatch(/not additive/);
  });
});

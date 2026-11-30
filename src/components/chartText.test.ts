import { describe, expect, it } from 'vitest';
import { chartText } from './chartText';

describe('chartText', () => {
  it('summarises time series per series with period, min, max and latest', () => {
    const t = chartText(
      {
        xAxis: { type: 'time' },
        series: [
          { name: 'Actual', type: 'line', data: [['2025-01-01', 2], ['2025-01-02', 6], ['2025-01-03', null]] },
          { name: 'band', type: 'line', silent: true, data: [['2025-01-01', 1]] },
        ],
      },
      'Daily chart',
    );
    expect(t.kind).toBe('stats');
    expect(t.rows).toHaveLength(1);
    expect(t.rows[0]).toEqual(['Actual', '2', '2025-01-01 to 2025-01-02', '2', '6', '4', '6 on 2025-01-02']);
    expect(t.summary).toContain('highest 6');
  });

  it('lists category charts value by value', () => {
    const t = chartText(
      { xAxis: { type: 'category', data: ['Jan', 'Feb'] }, series: [{ name: 'Plan', type: 'bar', data: [10, 20] }] },
      'Plan by month',
    );
    expect(t.kind).toBe('values');
    expect(t.rows).toEqual([['Jan', '10'], ['Feb', '20']]);
  });

  it('says so when there is nothing to plot', () => {
    expect(chartText({ series: [] }, 'Empty').rows).toEqual([]);
  });
});

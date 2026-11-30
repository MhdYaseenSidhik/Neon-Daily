import type { EChartsOption } from 'echarts';
import type { InventorySummaryRow } from '../data/types';
import { breakdown, type BreakdownKey } from '../data/inventorySelectors';
import { formatInr, formatInrFull, formatQty, titleCase } from '../data/format';
import { Chart, axisStyle, baseOption, useChartColors } from './Chart';
import { Card, EmptyState, QtyList } from './ui';

const TITLES: Record<BreakdownKey, string> = {
  materialType: 'Material type',
  movementClass: 'Movement class',
  inventoryStatus: 'Inventory status',
  criticality: 'Criticality',
  abcClass: 'ABC class',
  materialGroup: 'Material group',
};

/** One dimension of inventory_summary: material count (chart) plus quantity per unit and value (table). */
export function BreakdownPanel({ rows, by }: { rows: InventorySummaryRow[]; by: BreakdownKey }) {
  const c = useChartColors();
  const data = breakdown(rows, by);
  const option: EChartsOption = {
    ...baseOption(c),
    legend: { show: false },
    grid: { left: 8, right: 16, top: 8, bottom: 8, containLabel: true },
    tooltip: { ...(baseOption(c).tooltip as object), trigger: 'item' },
    xAxis: { type: 'value', ...axisStyle(c), minInterval: 1 },
    yAxis: { type: 'category', inverse: true, data: data.map((d) => titleCase(d.key)), ...axisStyle(c) },
    series: [{ type: 'bar', data: data.map((d) => d.materials), itemStyle: { color: c.series[0], borderRadius: 2 }, barMaxWidth: 20, name: 'Materials' }],
  };
  return (
    <Card title={`By ${TITLES[by].toLowerCase()}`} subtitle="Material count (chart); quantity per unit and value (table)">
      {data.length === 0 ? (
        <EmptyState title="Nothing to show" hint="No inventory rows match the filters." />
      ) : (
        <>
          <Chart option={option} height={Math.max(120, data.length * 36 + 24)} label={`Materials by ${TITLES[by].toLowerCase()}`} />
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-muted">
                  <th className="py-2 pr-3 font-semibold">{TITLES[by]}</th>
                  <th className="py-2 pr-3 text-right font-semibold">Materials</th>
                  <th className="py-2 pr-3 font-semibold">Available qty</th>
                  <th className="py-2 text-right font-semibold">Value</th>
                </tr>
              </thead>
              <tbody>
                {data.map((d) => (
                  <tr key={d.key} className="border-t border-line align-top">
                    <td className="py-2 pr-3 text-ink">{titleCase(d.key)}</td>
                    <td className="num py-2 pr-3 text-right">{d.materials}</td>
                    <td className="py-2 pr-3">
                      <QtyList qty={d.qtyByUom} format={(n, u) => formatQty(n, u)} />
                    </td>
                    <td className="num py-2 text-right" title={formatInrFull(d.valueInr)}>
                      {formatInr(d.valueInr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}

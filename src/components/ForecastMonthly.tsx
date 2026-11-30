import type { EChartsOption } from 'echarts';
import type { Forecast } from '../data/types';
import type { Filters } from '../data/filters';
import { monthlyTotals } from '../data/forecastSelectors';
import { formatMonth, formatQty } from '../data/format';
import { Chart, axisStyle, baseOption, useChartColors } from './Chart';
import { Card, EmptyState } from './ui';

/** byPlantMonth for the months the horizon touches; a month cut by the horizon is flagged partial with its days. */
export function ForecastMonthly({ f, days, uom, filters }: { f: Forecast; days: number; uom: string; filters: Filters }) {
  const c = useChartColors();
  const rows = monthlyTotals(f, uom, days, filters);
  const option: EChartsOption = {
    ...baseOption(c),
    legend: { show: false },
    tooltip: { ...(baseOption(c).tooltip as object), valueFormatter: (v) => formatQty(Number(v), uom) },
    xAxis: { type: 'category', data: rows.map((r) => r.month), ...axisStyle(c), axisLabel: { color: c.muted, fontSize: 12, hideOverlap: true, formatter: (m: string) => formatMonth(m) } },
    yAxis: { type: 'value', ...axisStyle(c), name: uom, nameTextStyle: { color: c.muted, fontSize: 12 }, axisLabel: { color: c.muted, fontSize: 12, formatter: (v: number) => v.toLocaleString('en-IN') } },
    series: [{ name: 'Forecast total', type: 'bar', data: rows.map((r) => r.predicted), itemStyle: { color: c.series[0], borderRadius: 2 }, barMaxWidth: 28 }],
  };
  return (
    <Card title={`Monthly forecast totals (${uom})`} subtitle="Forecast per calendar month for the plant. The plant total has no band.">
      {rows.length === 0 ? (
        <EmptyState title="No monthly totals" hint="No forecast months for this unit and filters." />
      ) : (
        <>
          <Chart option={option} height={260} label={`Monthly forecast totals in ${uom}`} />
          <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3 lg:grid-cols-4">
            {rows.map((r) => (
              <li key={r.month} className="flex flex-wrap items-baseline justify-between gap-2 border-t border-line py-1">
                <span className="text-muted">{formatMonth(r.month)}</span>
                <span className="num font-medium">{formatQty(r.predicted, uom)}</span>
                {r.partial && <span className="w-full text-xs text-warning">Partial month: {r.daysInHorizon} of {r.days} days are inside the horizon; the figure covers the whole month.</span>}
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

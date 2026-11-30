import type { EChartsOption } from 'echarts';
import type { KpiCatalogItem, KpiRow } from '../data/types';
import { kpiSeries } from '../data/kpiSelectors';
import { formatKpi, formatMonth, kpiFullValue } from '../data/format';
import { Chart, axisStyle, baseOption, useChartColors } from './Chart';

export function KpiTrendChart({ item, rows, plantIds }: { item: KpiCatalogItem; rows: KpiRow[]; plantIds: string[] }) {
  const c = useChartColors();
  const ids = plantIds.filter(Boolean);
  const first = kpiSeries(rows, ids[0], item.code);
  const option: EChartsOption = {
    ...baseOption(c),
    tooltip: {
      ...(baseOption(c).tooltip as object),
      valueFormatter: (v) => kpiFullValue(Number(v), item.uom),
    },
    xAxis: { type: 'category', data: first.map((p) => p.month), ...axisStyle(c), axisLabel: { color: c.muted, fontSize: 12, formatter: (m: string) => formatMonth(m) } },
    yAxis: { type: 'value', scale: true, ...axisStyle(c), axisLabel: { color: c.muted, fontSize: 12, formatter: (v: number) => formatKpi(v, item.uom) } },
    dataZoom: [{ type: 'inside' }],
    series: ids.map((id, i) => ({
      name: id === 'ALL_PLANTS' ? 'All plants (portfolio)' : id,
      type: 'line',
      showSymbol: false,
      lineStyle: { width: 2, color: c.series[i] },
      itemStyle: { color: c.series[i] },
      data: kpiSeries(rows, id, item.code).map((p) => p.value),
    })),
  };
  return <Chart option={option} label={`Monthly trend of ${item.label}`} />;
}

import type { EChartsOption } from 'echarts';
import { formatDate } from '../data/format';
import { Chart, axisStyle, baseOption, useChartColors } from './Chart';

export interface DailySeries {
  name: string;
  data: [string, number | null][];
  color?: string;
  dashed?: boolean;
  width?: number;
  /** when set, the series is drawn as bars */
  bars?: boolean;
}
export interface Band {
  name: string;
  lower: [string, number | null][];
  upper: [string, number | null][];
}
export interface Period {
  from: string;
  to: string;
  id: string;
}

/** Daily line chart with optional lower-upper band, shaded periods (planned shutdowns), a vertical marker and a brush. */
export function DailyChart({
  series,
  band,
  periods = [],
  marker,
  height = 340,
  label,
  unit,
  brush = true,
  zoomFrom,
  zoomTo,
}: {
  series: DailySeries[];
  band?: Band;
  periods?: Period[];
  marker?: { date: string; label: string };
  height?: number;
  label: string;
  unit?: string;
  brush?: boolean;
  zoomFrom?: string;
  zoomTo?: string;
}) {
  const c = useChartColors();
  const lines: NonNullable<EChartsOption['series']> = [];
  const list = lines as unknown[];
  if (band) {
    list.push({
      name: `${band.name} (lower)`,
      type: 'line',
      data: band.lower,
      stack: 'band',
      symbol: 'none',
      lineStyle: { opacity: 0 },
      tooltip: { show: false },
      silent: true,
    });
    list.push({
      name: band.name,
      type: 'line',
      data: band.upper.map((u, i) => [u[0], u[1] == null || band.lower[i][1] == null ? null : (u[1] as number) - (band.lower[i][1] as number)]),
      stack: 'band',
      symbol: 'none',
      lineStyle: { opacity: 0 },
      areaStyle: { color: c.band },
      tooltip: { show: false },
      silent: true,
    });
  }
  series.forEach((s, i) => {
    const color = s.color ?? c.series[i % c.series.length];
    const first = i === 0;
    list.push({
      name: s.name,
      type: s.bars ? 'bar' : 'line',
      data: s.data,
      showSymbol: false,
      symbol: 'none',
      sampling: 'lttb',
      lineStyle: { width: s.width ?? 1.6, color, type: s.dashed ? 'dashed' : 'solid' },
      itemStyle: { color },
      markArea:
        first && periods.length
          ? {
              silent: true,
              itemStyle: { color: c.shutdown, borderColor: c.shutdownLine, borderWidth: 0 },
              label: { show: false },
              data: periods.map((p) => [{ xAxis: p.from, name: `Planned shutdown ${p.id}` }, { xAxis: p.to }]),
            }
          : undefined,
      markLine:
        first && marker
          ? {
              silent: true,
              symbol: 'none',
              lineStyle: { color: c.muted, type: 'dashed' },
              label: { formatter: marker.label, color: c.muted, fontSize: 12 },
              data: [{ xAxis: marker.date }],
            }
          : undefined,
    });
  });
  const hasBand = Boolean(band);
  const names = [...series.map((s) => s.name), ...(hasBand ? [band!.name] : []), ...(periods.length ? [] : [])];
  const option: EChartsOption = {
    ...baseOption(c),
    legend: { ...(baseOption(c).legend as object), data: names },
    tooltip: {
      ...(baseOption(c).tooltip as object),
      valueFormatter: (v) => (v == null ? '–' : `${Number(v).toLocaleString('en-IN', { maximumFractionDigits: 1 })}${unit ? ` ${unit}` : ''}`),
      axisPointer: { type: 'line' },
    },
    grid: { left: 8, right: 16, top: 36, bottom: brush ? 56 : 8, containLabel: true },
    xAxis: { type: 'time', ...axisStyle(c), axisLabel: { color: c.muted, fontSize: 12, hideOverlap: true }, axisPointer: { label: { formatter: (p: { value: unknown }) => formatDate(new Date(p.value as number | string).toISOString().slice(0, 10)) } } },
    yAxis: { type: 'value', ...axisStyle(c), name: unit, nameTextStyle: { color: c.muted, fontSize: 12 }, axisLabel: { color: c.muted, fontSize: 12, formatter: (v: number) => v.toLocaleString('en-IN') } },
    dataZoom: brush
      ? [
          { type: 'inside', startValue: zoomFrom, endValue: zoomTo },
          { type: 'slider', height: 24, bottom: 8, startValue: zoomFrom, endValue: zoomTo, borderColor: c.border, textStyle: { color: c.muted } },
        ]
      : [],
    series: lines,
  };
  return <Chart option={option} height={height} label={label} />;
}

export function ShutdownLegend({ show, periods = [] }: { show: boolean; periods?: Period[] }) {
  if (!show) return null;
  const dates = periods.map((p) => `${p.id} ${formatDate(p.from)} to ${formatDate(p.to)}`).join('; ');
  return (
    <p className="mt-2 flex items-start gap-2 text-xs text-muted">
      <span className="mt-0.5 inline-block h-3 w-5 shrink-0 rounded-sm border border-line" style={{ background: 'var(--shutdown)' }} aria-hidden="true" />
      <span>Shaded: planned shutdown days{dates ? ` (${dates})` : ''}</span>
    </p>
  );
}

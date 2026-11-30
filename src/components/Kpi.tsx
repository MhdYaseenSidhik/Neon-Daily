import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import type { KpiCatalogItem } from '../data/types';
import { deltaTone, type KpiChange, type SeriesPoint, type Tone } from '../data/kpiSelectors';
import { MIXED_UNIT_QTY_NOTE, formatDate, formatKpi, formatMonth, formatPct, kpiFullValue } from '../data/format';
import { Chart, baseOption, useChartColors } from './Chart';

const toneClass: Record<Tone, string> = { good: 'text-success', bad: 'text-danger', neutral: 'text-muted' };

/** Change coloured against the catalog direction: neutral is never green or red. */
export function Delta({ item, delta, pct, label }: { item: KpiCatalogItem; delta: number | null; pct: number | null; label?: string }) {
  if (delta == null) return <span className="text-xs text-faint">{label ? `${label}: ` : ''}no data</span>;
  const tone = deltaTone(item.direction, delta);
  const Icon = delta > 0 ? ArrowUpRight : delta < 0 ? ArrowDownRight : Minus;
  const toneWord = tone === 'good' ? 'improvement' : tone === 'bad' ? 'deterioration' : 'neutral';
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${toneClass[tone]}`} data-tone={tone} title={`${toneWord} (${item.direction.replace(/_/g, ' ')})`}>
      <Icon size={14} aria-hidden="true" />
      <span className="num">
        {delta > 0 ? '+' : ''}
        {pct == null ? formatKpi(delta, item.uom) : formatPct(pct)}
      </span>
      {label && <span className="font-normal text-muted">{label}</span>}
    </span>
  );
}

export function Sparkline({ points, color, height = 36 }: { points: SeriesPoint[]; color?: string; height?: number }) {
  const c = useChartColors();
  const option = {
    ...baseOption(c),
    tooltip: { show: false },
    legend: { show: false },
    grid: { left: 0, right: 0, top: 2, bottom: 2 },
    xAxis: { type: 'category' as const, show: false, data: points.map((p) => p.month) },
    yAxis: { type: 'value' as const, show: false, scale: true },
    series: [{ type: 'line' as const, data: points.map((p) => p.value), showSymbol: false, lineStyle: { width: 1.5, color: color ?? c.accent }, silent: true }],
  };
  return <Chart option={option} height={height} label="Trend over the last 12 months" decorative />;
}

export function KpiTile({ item, change, trend, scopeLabel, asOf }: { item: KpiCatalogItem; change: KpiChange; trend: SeriesPoint[]; scopeLabel: string; asOf: string }) {
  return (
    <article className="card flex flex-col gap-2 p-4" aria-label={item.label}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-medium text-muted">{item.label}</h3>
        <span className="rounded-sm bg-surface-3 px-1.5 py-0.5 text-xs text-muted">{item.uom}</span>
      </div>
      <p className="num text-xl font-semibold text-ink sm:text-2xl" title={kpiFullValue(change.value, item.uom)}>
        {formatKpi(change.value, item.uom)}
      </p>
      <Delta item={item} delta={change.deltaPrior} pct={change.deltaPriorPct} label="vs prior month" />
      <Sparkline points={trend.slice(-12)} />
      <p className="text-xs text-muted">{item.definition}</p>
      {item.uom === 'QTY' && <p className="text-xs text-warning">{MIXED_UNIT_QTY_NOTE}</p>}
      <p className="text-xs text-faint">
        {scopeLabel} · {formatMonth(change.month)} · as of {formatDate(asOf)}
      </p>
    </article>
  );
}

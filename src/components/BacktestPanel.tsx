import type { ForecastHoldout } from '../data/types';
import type { Filters } from '../data/filters';
import { backtestDay, backtestMonth, backtestMaterial } from '../data/backtestSelectors';
import { formatDate, formatMonth, formatNumber, formatQty, formatRatioPct } from '../data/format';
import { DailyChart } from './DailyChart';
import { Chart, axisStyle, baseOption, useChartColors } from './Chart';
import { Badge, Card, EmptyState } from './ui';
import type { EChartsOption } from 'echarts';

/** The backtest: actual vs predicted on held-out days. Always labelled as a backtest, never as a forecast. */
export function BacktestPanel({ h, uom, materialId, filters }: { h: ForecastHoldout; uom: string; materialId: string; filters: Filters }) {
  const c = useChartColors();
  const mat = materialId ? backtestMaterial(h, materialId) : [];
  const day = backtestDay(h, uom, filters);
  const month = backtestMonth(h, uom, filters);
  const sd = h.error.shutdownDays;
  const monthOption: EChartsOption = {
    ...baseOption(c),
    tooltip: { ...(baseOption(c).tooltip as object), valueFormatter: (v) => formatQty(Number(v), uom) },
    xAxis: { type: 'category', data: month.map((m) => m.month), ...axisStyle(c), axisLabel: { color: c.muted, fontSize: 12, hideOverlap: true, formatter: (m: string) => formatMonth(m) } },
    yAxis: { type: 'value', ...axisStyle(c), name: uom, nameTextStyle: { color: c.muted, fontSize: 12 }, axisLabel: { color: c.muted, fontSize: 12, formatter: (v: number) => v.toLocaleString('en-IN') } },
    series: [
      { name: 'Actual', type: 'bar', data: month.map((m) => m.actual), itemStyle: { color: c.actual }, barMaxWidth: 16 },
      { name: 'Predicted (backtest)', type: 'bar', data: month.map((m) => m.predicted), itemStyle: { color: c.series[0] }, barMaxWidth: 16 },
    ],
  };
  const dailyData = materialId ? mat.map((r) => ({ date: r.date, actual: r.actual, predicted: r.predicted })) : day;
  return (
    <div className="grid grid-cols-1 gap-4" data-testid="backtest">
      <div role="note" className="rounded-sm bg-info-soft px-3 py-2 text-sm text-info">
        <Badge tone="info">Backtest</Badge> <span className="ml-1">{h.note} Held-out days: {formatDate(h.holdoutFrom)} to {formatDate(h.holdoutTo)}. These are not forecasts of future days.</span>
      </div>
      <Card title={`Backtest: actual vs predicted by day, ${materialId || 'plant'} (${uom})`} subtitle="Dashed line = predicted by the model for days it did not see.">
        {dailyData.length === 0 ? (
          <EmptyState title="No backtest rows" hint="No held-out days for this unit and filters." />
        ) : (
          <DailyChart
            label={`Backtest actual vs predicted by day, ${materialId || 'plant'}`}
            unit={uom}
            brush
            series={[
              { name: 'Actual', data: dailyData.map((r) => [r.date, r.actual]), color: c.actual, width: 1.4 },
              { name: 'Predicted (backtest)', data: dailyData.map((r) => [r.date, r.predicted]), color: c.series[0], dashed: true, width: 1.6 },
            ]}
            band={materialId && mat[0]?.lower != null ? { name: 'Backtest band 0.1–0.9', lower: mat.map((r) => [r.date, r.lower]), upper: mat.map((r) => [r.date, r.upper]) } : undefined}
          />
        )}
      </Card>
      <Card title={`Backtest by month (${uom})`} subtitle="Held-out 2025: actual against predicted per month for the plant.">
        {month.length === 0 ? <EmptyState title="No monthly rows" /> : <Chart option={monthOption} height={260} label={`Backtest monthly totals in ${uom}`} />}
      </Card>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Shutdown-day comparison (backtest)" subtitle="Mixed-unit indicator: average over material-days of every unit (EA, SET, L), so it is not a quantity. Read the ratio.">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-sm bg-surface-2 p-3"><p className="text-xs text-muted">Actual average (mixed units)</p><p className="num mt-1 text-xl font-semibold">{formatNumber(sd.actualAvg, 2)}</p></div>
            <div className="rounded-sm bg-surface-2 p-3"><p className="text-xs text-muted">Predicted average (mixed units)</p><p className="num mt-1 text-xl font-semibold">{formatNumber(sd.predictedAvg, 2)}</p></div>
          </div>
          <p className="mt-3 text-sm text-muted">On shutdown days the model predicts about {formatNumber(sd.predictedAvg / sd.actualAvg, 1)} times the actual consumption: it was not given the shutdown dates and does not capture the drop.</p>
        </Card>
        <Card title="Errors and leaderboard (backtest)">
          <p className="text-sm text-muted">Daily MAE <strong className="num text-ink">{formatNumber(h.error.mae, 2)}</strong> · daily WAPE <strong className="num text-ink">{formatRatioPct(h.error.wape)}</strong></p>
          <p className="mt-1 text-sm text-muted">
            {h.error.totals.map((t) => `${t.days}-day totals WAPE ${formatRatioPct(t.wape)}`).join(' · ')}
          </p>
          <table className="mt-3 w-full text-sm">
            <thead><tr className="text-left text-xs uppercase tracking-wide text-muted"><th className="py-1 font-semibold">Model</th><th className="py-1 text-right font-semibold">{h.metric.name}</th></tr></thead>
            <tbody>
              {h.leaderboard.map((l) => (
                <tr key={l.model} className="border-t border-line"><td className="py-1">{l.model}</td><td className="num py-1 text-right">{formatNumber(l.metric, 3)}</td></tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  );
}

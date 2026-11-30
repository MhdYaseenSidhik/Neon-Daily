import { useDataset } from '../data/useDataset';
import type { Filters } from '../data/filters';
import { addDays } from '../data/consumptionSelectors';
import { backtestMaterial } from '../data/backtestSelectors';
import { formatQty } from '../data/format';
import { materialSeries } from '../data/forecastSelectors';
import { DailyChart, ShutdownLegend } from './DailyChart';
import { useChartColors } from './Chart';
import { Card, EmptyState, ErrorState, Skeleton } from './ui';
import { shutdownPeriods } from '../data/consumptionSelectors';

/** Material detail charts: last 365 days of consumption, the 2025 backtest, and the 2026 forecast with its band. */
export function MaterialCharts({ materialId, uom }: { materialId: string; uom: string; filters: Filters }) {
  const consumption = useDataset('consumption_daily');
  const holdout = useDataset('forecast_holdout');
  const forecast = useDataset('forecast');
  const c = useChartColors();

  return (
    <div className="mt-4 grid grid-cols-1 gap-4">
      <Card title="Daily consumption, last 365 days" subtitle={`Net issues (261 minus 262) in ${uom}`}>
        {consumption.status === 'loading' && <Skeleton className="h-72" />}
        {consumption.status === 'error' && <ErrorState message={consumption.error} onRetry={consumption.retry} />}
        {consumption.status === 'ready' &&
          (() => {
            const rows = consumption.data.rows.filter((r) => r.materialId === materialId);
            const from = addDays(consumption.data.to, -364);
            const data = rows.filter((r) => r.date >= from).sort((a, b) => a.date.localeCompare(b.date)).map((r) => [r.date, r.netConsumption] as [string, number]);
            return data.length ? (
              <DailyChart series={[{ name: 'Net consumption', data, color: c.actual }]} unit={uom} label={`Daily consumption of ${materialId}`} brush={false} />
            ) : (
              <EmptyState title="No consumption rows" hint="consumption_daily.json has no rows for this material." />
            );
          })()}
      </Card>
      <Card title="Backtest: actual vs predicted, held-out 2025" subtitle="Backtest on days the model did not see. This is not a forecast of future days.">
        {holdout.status === 'loading' && <Skeleton className="h-72" />}
        {holdout.status === 'error' && <ErrorState message={holdout.error} onRetry={holdout.retry} />}
        {holdout.status === 'ready' &&
          (() => {
            const rows = backtestMaterial(holdout.data, materialId);
            if (!rows.length) return <EmptyState title="No backtest series" hint="forecast_holdout.json has no series for this material." />;
            return (
              <DailyChart
                series={[
                  { name: 'Actual', data: rows.map((r) => [r.date, r.actual]), color: c.actual },
                  { name: 'Predicted (backtest)', data: rows.map((r) => [r.date, r.predicted]), color: c.series[0], dashed: true },
                ]}
                band={rows[0].lower != null ? { name: 'Backtest band (0.1–0.9)', lower: rows.map((r) => [r.date, r.lower]), upper: rows.map((r) => [r.date, r.upper]) } : undefined}
                unit={uom}
                label={`Backtest of ${materialId}`}
                brush={false}
              />
            );
          })()}
      </Card>
      <Card title="Forecast 2026 with band" subtitle="Daily forecast of future days with its 0.1–0.9 band. The model was not given the planned shutdown dates.">
        {forecast.status === 'loading' && <Skeleton className="h-72" />}
        {forecast.status === 'error' && <ErrorState message={forecast.error} onRetry={forecast.retry} />}
        {forecast.status === 'ready' &&
          (() => {
            const f = forecast.data;
            if (!f.available) return <EmptyState title="No forecast available" hint={f.reason ?? ''} />;
            const pts = materialSeries(f, materialId, 365);
            if (!pts.length) return <EmptyState title="No forecast rows" hint="forecast.json has no rows for this material." />;
            const totals = f.totals.filter((t) => t.materialId === materialId);
            return (
              <>
                <ul className="mb-3 flex flex-wrap gap-4 text-sm">
                  {totals.sort((a, b) => a.days - b.days).map((t) => (
                    <li key={t.days} className="num">
                      <span className="text-muted">{t.days} days:</span> <strong>{formatQty(t.predicted, t.uom)}</strong>
                    </li>
                  ))}
                </ul>
                <DailyChart
                  series={[{ name: 'Forecast (mean)', data: pts.map((p) => [p.date, p.predicted]), color: c.series[0] }]}
                  band={{ name: 'Band 0.1–0.9', lower: pts.map((p) => [p.date, p.lower]), upper: pts.map((p) => [p.date, p.upper]) }}
                  periods={shutdownPeriods(f.plannedShutdownDays)}
                  unit={uom}
                  label={`Forecast of ${materialId}`}
                  brush={false}
                />
                <ShutdownLegend show periods={shutdownPeriods(f.plannedShutdownDays)} />
              </>
            );
          })()}
      </Card>
    </div>
  );
}

import { useMemo } from 'react';
import type { Forecast, ConsumptionDaily } from '../data/types';
import type { Filters } from '../data/filters';
import { addDays, dailySeries, filterConsumption, shutdownPeriods } from '../data/consumptionSelectors';
import { horizonEnd, horizonMonths, materialSeries, plantDaySeries, shutdownDatesInHorizon } from '../data/forecastSelectors';
import { formatDate } from '../data/format';
import { DailyChart, ShutdownLegend } from './DailyChart';
import { useChartColors } from './Chart';
import { Card, EmptyState } from './ui';

/** Last 90 days of actuals, then the daily forecast to the horizon; for one material it carries the lower-upper band. */
export function ForecastChart({ f, consumption, days, uom, materialId, filters }: { f: Forecast; consumption: ConsumptionDaily; days: number; uom: string; materialId: string; filters: Filters }) {
  const c = useChartColors();
  const from = f.forecastFrom ?? '';
  const end = horizonEnd(from, days);
  const model = useMemo(() => {
    const actualFrom = addDays(consumption.to, -89);
    const rows = filterConsumption(consumption.rows, filters, { uom, materialId: materialId || undefined }).filter((r) => r.date >= actualFrom);
    const actual = dailySeries(rows);
    if (materialId) {
      const pts = materialSeries(f, materialId, days);
      return { actual, forecast: pts.map((p) => [p.date, p.predicted] as [string, number]), lower: pts.map((p) => [p.date, p.lower] as [string, number | null]), upper: pts.map((p) => [p.date, p.upper] as [string, number | null]), band: true };
    }
    const pts = plantDaySeries(f, uom, days, filters);
    return { actual, forecast: pts.map((p) => [p.date, p.value] as [string, number]), lower: [], upper: [], band: false };
  }, [f, consumption, days, uom, materialId, filters]);
  const periods = shutdownPeriods(f.plannedShutdownDays.filter((d) => d.date <= end));
  const nShutdown = shutdownDatesInHorizon(f, days).length;
  if (!model.forecast.length) return <Card title="Daily forecast"><EmptyState title="No forecast for this selection" hint="Pick a material or unit that has forecast rows." /></Card>;
  return (
    <Card
      title={`Daily forecast: ${materialId || 'plant total'} (${uom}), ${days} days`}
      subtitle={`Last 90 days of actuals to ${formatDate(consumption.to)}, then the forecast from ${formatDate(from)} to ${formatDate(end)} (${days} days, ${horizonMonths(days)} months).${model.band ? ' Shaded band: lower 0.1 to upper 0.9 quantile of the day.' : ' The plant total has no band, because quantiles cannot be summed; pick a material to see its band.'}`}
    >
      <DailyChart
        label={`Actual consumption then forecast, ${materialId || 'plant total'}`}
        unit={uom}
        brush={false}
        height={360}
        marker={{ date: from, label: 'Forecast start' }}
        periods={periods}
        series={[
          { name: 'Actual (last 90 days)', data: model.actual.map((p) => [p.date, p.value]), color: c.actual, width: 1.4 },
          { name: 'Forecast (mean)', data: model.forecast, color: c.series[0], width: 1.6, dashed: true },
        ]}
        band={model.band ? { name: 'Forecast band 0.1–0.9', lower: model.lower, upper: model.upper } : undefined}
      />
      <ShutdownLegend show={periods.length > 0} periods={periods} />
      <p className="mt-2 text-xs text-muted">
        {nShutdown > 0 ? `${nShutdown} planned shutdown days fall inside this horizon (${periods.map((p) => `${p.id}: ${formatDate(p.from)} to ${formatDate(p.to)}`).join('; ')}). ` : 'No planned shutdown day falls inside this horizon. '}
        The model was not given the planned shutdown dates, so the forecast does not show their effect.
      </p>
    </Card>
  );
}

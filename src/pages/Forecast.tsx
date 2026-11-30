import { useMemo } from 'react';
import { useCore } from '../data/CoreContext';
import { useDataset } from '../data/useDataset';
import { forecastUnits, horizonMonths } from '../data/forecastSelectors';
import { formatDate } from '../data/format';
import { useFilters, useParam } from '../lib/router';
import { Card, Chips, EmptyState, ErrorState, LoadingBlock, Notice, PageHeader, SelectField } from '../components/ui';
import { ForecastTotals } from '../components/ForecastTotals';
import { ForecastChart } from '../components/ForecastChart';
import { ForecastMonthly } from '../components/ForecastMonthly';
import { ModelPanel } from '../components/ModelPanel';
import { BacktestPanel } from '../components/BacktestPanel';

export default function Forecast() {
  const { manifest } = useCore();
  const [f] = useFilters();
  const [h, setH] = useParam('h', '90');
  const [tab, setTab] = useParam('tab', 'forecast');
  const [uomParam, setUom] = useParam('unit', 'EA');
  const [material, setMaterial] = useParam('material', '');
  const forecast = useDataset('forecast');
  const consumption = useDataset('consumption_daily');
  const holdout = useDataset('forecast_holdout');
  const fc = forecast.status === 'ready' ? forecast.data : null;
  const units = useMemo(() => (fc ? forecastUnits(fc) : []), [fc]);
  const materials = useMemo(() => {
    if (!fc) return [];
    const ids = new Map<string, string>();
    for (const t of fc.totals) if (t.uom === (units.includes(uomParam) ? uomParam : units[0]) && (!f.group || t.materialGroup === f.group) && (!f.type || t.materialType === f.type)) ids.set(t.materialId, t.materialGroup);
    return [...ids.keys()].sort();
  }, [fc, units, uomParam, f.group, f.type]);

  if (forecast.status === 'loading' || consumption.status === 'loading') return (<><PageHeader title="Demand forecast" /><LoadingBlock rows={2} /></>);
  if (forecast.status === 'error') return <ErrorState message={forecast.error} onRetry={forecast.retry} />;
  if (consumption.status === 'error') return <ErrorState message={consumption.error} onRetry={consumption.retry} />;

  const d = forecast.data;
  const uom = units.includes(uomParam) ? uomParam : units[0] ?? 'EA';
  const matId = materials.includes(material) ? material : '';
  const horizons = d.horizons;
  const days = horizons.find((x) => String(x.days) === h)?.days ?? horizons[0]?.days ?? 90;

  return (
    <>
      <PageHeader title="Demand forecast" description="Daily demand forecast per material for the coming year, as quantity. Forecast days, their band and horizon are shown with the backtest kept separate.">
        <Chips label="View" value={tab} onChange={setTab} options={[{ value: 'forecast', label: 'Forecast' }, { value: 'backtest', label: 'Backtest' }]} />
      </PageHeader>
      {!d.available && (
        <Notice tone="warning">No forecast is available: {d.reason}. Only the backtest is shown.</Notice>
      )}
      {d.available && (
        <>
          <div className="card mb-4 flex flex-wrap items-end gap-4 p-3">
            {tab === 'forecast' && (
              <div>
                <p className="mb-1 text-xs font-medium text-muted">Horizon</p>
                <Chips label="Forecast horizon" value={days} onChange={(v) => setH(String(v))} options={horizons.map((x) => ({ value: x.days, label: `${x.label} (${x.days} days)` }))} />
              </div>
            )}
            <div>
              <p className="mb-1 text-xs font-medium text-muted">Unit of measure</p>
              <Chips label="Unit of measure" value={uom} onChange={(v) => { setUom(v); setMaterial(''); }} options={units.map((u) => ({ value: u, label: u }))} />
            </div>
            <SelectField label="Material (band and detail)" value={matId} onChange={setMaterial}>
              <option value="">Plant total</option>
              {materials.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </SelectField>
            <p className="text-xs text-muted">
              Forecast {formatDate(d.forecastFrom ?? '')} to {formatDate(d.forecastTo ?? '')} · {d.predictionLength} days · filters from the bar above apply.
            </p>
          </div>
          {tab === 'forecast' && (
            <>
              <Notice tone="warning">The model was not given the planned shutdown dates: Context Flow uses covariates as history only. Shutdown days are shaded for reference.</Notice>
              <p className="mb-4 text-sm text-muted">
                Showing {days} days = {horizonMonths(days)} months. Totals below are the published sums for dayAhead 1 to {days}.
              </p>
              <div className="grid grid-cols-1 gap-4">
                <ForecastChart f={d} consumption={consumption.data} days={days} uom={uom} materialId={matId} filters={f} />
                <ForecastTotals f={d} days={days} filters={f} />
                <ForecastMonthly f={d} days={days} uom={uom} filters={f} />
                {manifest.forecast && <ModelPanel m={manifest.forecast} />}
              </div>
            </>
          )}
        </>
      )}
      {(tab === 'backtest' || !d.available) &&
        (holdout.status === 'loading' ? (
          <LoadingBlock rows={2} />
        ) : holdout.status === 'error' ? (
          <ErrorState message={holdout.error} onRetry={holdout.retry} />
        ) : (
          <>
            <BacktestPanel h={holdout.data} uom={uom} materialId={matId} filters={f} />
            {manifest.forecast && <div className="mt-4"><ModelPanel m={manifest.forecast} /></div>}
          </>
        ))}
      {!d.available && !manifest.forecast && <Card><EmptyState title="No forecast" /></Card>}
    </>
  );
}

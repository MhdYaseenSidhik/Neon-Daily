import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';
import { useDataset } from '../data/useDataset';
import { addDays, dailySeries, filterConsumption, inRange, monthlyTotals, movingAverage, summarise, unitsOf } from '../data/consumptionSelectors';
import { formatDate, formatMonth, formatQty, titleCase } from '../data/format';
import { useFilters, useParam } from '../lib/router';
import { Chart, axisStyle, baseOption, useChartColors } from '../components/Chart';
import { DailyChart } from '../components/DailyChart';
import { Card, Chips, EmptyState, ErrorState, LoadingBlock, Notice, PageHeader, SelectField } from '../components/ui';
import { useCore } from '../data/CoreContext';

export default function Consumption() {
  const { dims } = useCore();
  const [f, , clear] = useFilters();
  const [uom, setUom] = useParam('unit', 'EA');
  const [material, setMaterial] = useParam('material', '');
  const [range, setRange] = useParam('range', '12m');
  const [ma, setMa] = useParam('ma', 'both');
  const data = useDataset('consumption_daily');
  const c = useChartColors();

  const all = data.status === 'ready' ? data.data.rows : [];
  const units = useMemo(() => unitsOf(all), [all]);
  const materials = useMemo(() => {
    const seen = new Map<string, string>();
    for (const r of all) if (r.uom === uom && (!f.group || r.materialGroup === f.group) && (!f.type || r.materialType === f.type)) seen.set(r.materialId, r.materialGroup);
    return [...seen.keys()].sort();
  }, [all, uom, f.group, f.type]);

  if (data.status === 'loading') return (<><PageHeader title="Daily consumption" /><LoadingBlock rows={2} /></>);
  if (data.status === 'error') return <ErrorState message={data.error} onRetry={data.retry} />;

  const d = data.data;
  const matId = materials.includes(material) ? material : '';
  const rows = filterConsumption(d.rows, f, { uom, materialId: matId || undefined });
  const daily = dailySeries(rows);
  const last = d.to;
  const rangeFrom = range === '90d' ? addDays(last, -89) : range === '12m' ? addDays(last, -364) : d.from;
  const visible = inRange(daily, rangeFrom, last);
  const sum = summarise(visible);
  const months = monthlyTotals(daily);
  const ma7 = movingAverage(daily, 7);
  const ma30 = movingAverage(daily, 30);
  const scope = matId ? matId : f.group ? `${titleCase(f.group)} group` : 'All material groups of this unit';
  const dateRange = d.from === '' ? '' : `${formatDate(d.from)} to ${formatDate(d.to)}`;

  const monthOption: EChartsOption = {
    ...baseOption(c),
    legend: { show: false },
    tooltip: { ...(baseOption(c).tooltip as object), valueFormatter: (v) => formatQty(Number(v), uom) },
    xAxis: { type: 'category', data: months.map((m) => m.month), ...axisStyle(c), axisLabel: { color: c.muted, fontSize: 12, hideOverlap: true, formatter: (m: string) => formatMonth(m) } },
    yAxis: { type: 'value', ...axisStyle(c), name: uom, nameTextStyle: { color: c.muted, fontSize: 12 }, axisLabel: { color: c.muted, fontSize: 12, formatter: (v: number) => v.toLocaleString('en-IN') } },
    dataZoom: [{ type: 'inside' }],
    series: [{ name: 'Monthly total', type: 'bar', data: months.map((m) => m.value), itemStyle: { color: c.series[0] }, barMaxWidth: 14 }],
  };

  return (
    <>
      <PageHeader title="Daily consumption" description={`Daily net consumption (issues 261 minus reversals 262), ${dateRange}. Days without movements are 0. One unit of measure at a time; units are never added together.`}>
        <Chips label="Unit of measure" value={uom} onChange={(v) => { setUom(v); setMaterial(''); }} options={units.map((u) => ({ value: u, label: u }))} />
      </PageHeader>
      <div className="card mb-4 flex flex-wrap items-end gap-3 p-3">
        <SelectField label="Material" value={matId} onChange={setMaterial}>
          <option value="">All materials ({materials.length})</option>
          {materials.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </SelectField>
        <div>
          <p className="mb-1 text-xs font-medium text-muted">Range</p>
          <Chips label="Date range" value={range} onChange={setRange} options={[{ value: '90d', label: 'Last 90 days' }, { value: '12m', label: 'Last 12 months' }, { value: 'all', label: 'All history' }]} />
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-muted">Moving average</p>
          <Chips label="Moving average" value={ma} onChange={setMa} options={[{ value: 'both', label: '7 and 30 days' }, { value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: 'none', label: 'Off' }]} />
        </div>
      </div>
      <Notice tone="info">The group, type and plant filters in the filter bar apply here. The data holds no historical shutdown periods, so no past days are shaded; planned shutdown days of 2026 are shaded on the Demand forecast screen. {dims.plants.length === 1 ? '' : ''}</Notice>
      {daily.length === 0 ? (
        <Card><EmptyState title="No consumption for this selection" hint="Daily consumption appears here when the unit, group and material have rows." action={<button type="button" className="btn mt-2" onClick={clear}>Clear filters</button>} /></Card>
      ) : (
        <>
          <section aria-label="Summary" className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Card title={`Total in range (${uom})`}><p className="num text-xl font-semibold sm:text-2xl">{formatQty(sum.total, uom)}</p><p className="mt-1 text-xs text-muted">{formatDate(rangeFrom)} to {formatDate(last)}</p></Card>
            <Card title="Average per day"><p className="num text-xl font-semibold sm:text-2xl">{formatQty(sum.avgPerDay, uom, 1)}</p><p className="mt-1 text-xs text-muted">{scope}</p></Card>
            <Card title="Peak day"><p className="num text-xl font-semibold sm:text-2xl">{sum.peak ? formatQty(sum.peak.value, uom) : '–'}</p><p className="mt-1 text-xs text-muted">{sum.peak ? formatDate(sum.peak.date) : ''}</p></Card>
            <Card title="Days covered"><p className="num text-xl font-semibold sm:text-2xl">{sum.days.toLocaleString('en-IN')}</p><p className="mt-1 text-xs text-muted">in the selected range</p></Card>
          </section>
          <Card title={`Daily net consumption: ${scope} (${uom})`} subtitle="Drag the slider under the chart to change the date range.">
            <DailyChart
              label={`Daily net consumption, ${scope}`}
              unit={uom}
              zoomFrom={rangeFrom}
              zoomTo={last}
              series={[
                { name: 'Net consumption', data: daily.map((p) => [p.date, p.value]), color: c.actual, width: 1.2 },
                ...(ma === 'both' || ma === '7' ? [{ name: '7-day average', data: daily.map((p, i) => [p.date, ma7[i]] as [string, number | null]), color: c.series[0], width: 2 }] : []),
                ...(ma === 'both' || ma === '30' ? [{ name: '30-day average', data: daily.map((p, i) => [p.date, ma30[i]] as [string, number | null]), color: c.series[2], width: 2 }] : []),
              ]}
            />
          </Card>
          <div className="mt-4">
            <Card title={`Monthly totals (${uom})`} subtitle="Sum of daily net consumption per calendar month">
              <Chart option={monthOption} height={280} label="Monthly consumption totals" />
            </Card>
          </div>
        </>
      )}
    </>
  );
}

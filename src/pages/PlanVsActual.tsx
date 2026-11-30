import { useMemo } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { EChartsOption } from 'echarts';
import { useDataset } from '../data/useDataset';
import { filterPlan, planByGroup, planByMonth, planByPlant, planTotal, type PlanAgg } from '../data/planSelectors';
import { formatInr, formatInrFull, formatMonth, formatPct, titleCase } from '../data/format';
import { useFilters, useParam } from '../lib/router';
import { DataTable } from '../components/DataTable';
import { Chart, axisStyle, baseOption, useChartColors } from '../components/Chart';
import { Card, Chips, EmptyState, ErrorState, LoadingBlock, Notice, PageHeader } from '../components/ui';

const inrCell = (v: number) => <span title={formatInrFull(v)}>{formatInr(v)}</span>;

function columnsFor(first: string, keyFmt: (k: string) => string): ColumnDef<PlanAgg, any>[] {
  return [
    { accessorKey: 'key', header: first, cell: ({ getValue }) => keyFmt(getValue()) },
    { accessorKey: 'planValueInr', header: 'Plan value', meta: { numeric: true }, cell: ({ getValue }) => inrCell(getValue()) },
    { accessorKey: 'actualPoValueInr', header: 'PO value', meta: { numeric: true }, cell: ({ getValue }) => inrCell(getValue()) },
    { accessorKey: 'actualGrValueInr', header: 'GR value', meta: { numeric: true }, cell: ({ getValue }) => inrCell(getValue()) },
    { accessorKey: 'varianceInr', header: 'Variance', meta: { numeric: true }, cell: ({ getValue }) => inrCell(getValue()) },
    { accessorKey: 'variancePct', header: 'Variance %', meta: { numeric: true }, cell: ({ getValue }) => (getValue() == null ? '–' : formatPct(getValue())) },
  ];
}

export default function PlanVsActual() {
  const [f] = useFilters();
  const [view, setView] = useParam('view', 'month');
  const [shutdownOnly, setShutdownOnly] = useParam('sd', 'all');
  const data = useDataset('plan_vs_actual');
  const c = useChartColors();
  const cols = useMemo(
    () => ({
      month: columnsFor('Month', formatMonth),
      group: columnsFor('Material group', titleCase),
      plant: columnsFor('Plant', (k) => k),
    }),
    [],
  );
  if (data.status === 'loading') return (<><PageHeader title="Plan vs actual" /><LoadingBlock rows={2} /></>);
  if (data.status === 'error') return <ErrorState message={data.error} onRetry={data.retry} />;

  const rows = filterPlan(data.data.rows, f, shutdownOnly === 'shutdown');
  const byMonth = planByMonth(rows);
  const total = planTotal(rows);
  const option: EChartsOption = {
    ...baseOption(c),
    tooltip: { ...(baseOption(c).tooltip as object), valueFormatter: (v) => formatInrFull(Number(v)) },
    xAxis: { type: 'category', data: byMonth.map((m) => m.key), ...axisStyle(c), axisLabel: { color: c.muted, fontSize: 12, formatter: (m: string) => formatMonth(m) } },
    yAxis: { type: 'value', ...axisStyle(c), axisLabel: { color: c.muted, fontSize: 12, formatter: (v: number) => formatInr(v) } },
    dataZoom: [{ type: 'inside' }],
    series: [
      { name: 'Plan value', type: 'bar', data: byMonth.map((m) => m.planValueInr), itemStyle: { color: c.series[4] }, barMaxWidth: 14 },
      { name: 'PO value', type: 'bar', data: byMonth.map((m) => m.actualPoValueInr), itemStyle: { color: c.series[0] }, barMaxWidth: 14 },
      { name: 'GR value', type: 'bar', data: byMonth.map((m) => m.actualGrValueInr), itemStyle: { color: c.series[1] }, barMaxWidth: 14 },
    ],
  };
  const table = view === 'group' ? planByGroup(rows) : view === 'plant' ? planByPlant(rows) : byMonth;
  const key = view === 'group' ? 'group' : view === 'plant' ? 'plant' : 'month';
  return (
    <>
      <PageHeader title="Plan vs actual" description="Value-based comparison in INR of the business plan, purchase orders and goods receipts. Not a quantity view.">
        <Chips label="Shutdown-driven" value={shutdownOnly} onChange={setShutdownOnly} options={[{ value: 'all', label: 'All rows' }, { value: 'shutdown', label: 'Shutdown-driven only' }]} />
      </PageHeader>
      <Notice tone="info">Value-based (INR): plan, PO and GR are values, not quantities. Variance is as published by the source; variance % is variance divided by plan value of the selection.</Notice>
      <section aria-label="Totals" className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          ['Plan value', total.planValueInr],
          ['PO value', total.actualPoValueInr],
          ['GR value', total.actualGrValueInr],
          ['Variance', total.varianceInr],
        ].map(([k, v]) => (
          <Card key={k as string} title={k as string}>
            <p className="num text-xl font-semibold sm:text-2xl" title={formatInrFull(v as number)}>{formatInr(v as number)}</p>
            {k === 'Variance' && <p className="mt-1 text-xs text-muted">{total.variancePct == null ? '–' : formatPct(total.variancePct)} of plan</p>}
          </Card>
        ))}
      </section>
      {rows.length === 0 ? (
        <Card><EmptyState title="No plan rows match" hint="Plan versus actual rows appear when the filters allow at least one. Clear the filters to see all 24 months." /></Card>
      ) : (
        <>
          <Card title="Plan, PO and GR value by month (INR)" className="mb-4">
            <Chart option={option} label="Plan, PO and GR value by month" />
          </Card>
          <Card
            title="Detail"
            actions={<Chips label="Group by" value={view} onChange={setView} options={[{ value: 'month', label: 'Month' }, { value: 'group', label: 'Material group' }, { value: 'plant', label: 'Plant' }]} />}
          >
            <DataTable data={table} columns={cols[key]} label="Plan versus actual table" empty={<EmptyState title="No rows" />} initialSort={key === 'month' ? [{ id: 'key', desc: true }] : []} />
          </Card>
        </>
      )}
    </>
  );
}

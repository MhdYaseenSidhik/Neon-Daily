import { useMemo } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { useCore } from '../data/CoreContext';
import { kpiChange, kpiMonthInRange, kpiMonths, kpiNotFilteredNote, kpiPlantId, kpiSeries, type KpiChange } from '../data/kpiSelectors';
import type { KpiCatalogItem } from '../data/types';
import { MIXED_UNIT_QTY_NOTE, formatKpi, formatMonth, kpiFullValue } from '../data/format';
import { useFilters, useParam } from '../lib/router';
import { Delta, Sparkline } from '../components/Kpi';
import { DataTable } from '../components/DataTable';
import { Badge, Card, Chips, EmptyState, Notice, PageHeader } from '../components/ui';
import { KpiTrendChart } from '../components/KpiTrendChart';

interface Row {
  item: KpiCatalogItem;
  change: KpiChange;
  spark: { month: string; value: number }[];
}

export default function Scorecard() {
  const { kpis, dims } = useCore();
  const [f] = useFilters();
  const [scope, setScope] = useParam('scope', 'filter');
  const [selected, setSelected] = useParam('kpi', '');
  const plantId = scope === 'all' ? 'ALL_PLANTS' : kpiPlantId(f);
  const months = kpiMonths(kpis.rows);
  const month = kpiMonthInRange(months, f);
  const note = kpiNotFilteredNote(f);
  const plantOption = dims.plants[0]?.plantId ?? '';

  const rows = useMemo<Row[]>(
    () =>
      kpis.catalog.map((item) => {
        const s = kpiSeries(kpis.rows, plantId, item.code);
        return { item, change: kpiChange(s, month), spark: s.slice(-12) };
      }),
    [kpis, plantId, month],
  );

  const columns = useMemo<ColumnDef<Row, any>[]>(
    () => [
      { id: 'label', header: 'KPI', accessorFn: (r) => r.item.label, cell: ({ row }) => (
        <div className="min-w-[12rem]">
          <p className="font-medium text-ink">{row.original.item.label}</p>
          <p className="text-xs text-muted">{row.original.item.definition}</p>
        </div>
      ) },
      { id: 'uom', header: 'Unit', accessorFn: (r) => r.item.uom, cell: ({ getValue }) => <Badge>{getValue() === 'QTY' ? 'QTY (mixed units)' : (getValue() as string)}</Badge> },
      { id: 'value', header: 'Latest', meta: { numeric: true }, accessorFn: (r) => r.change.value ?? -Infinity, cell: ({ row }) => <span title={kpiFullValue(row.original.change.value, row.original.item.uom)}>{formatKpi(row.original.change.value, row.original.item.uom)}</span> },
      { id: 'prior', header: 'Prior month', meta: { numeric: true }, accessorFn: (r) => r.change.prior ?? -Infinity, cell: ({ row }) => formatKpi(row.original.change.prior, row.original.item.uom) },
      { id: 'dm', header: 'vs prior month', enableSorting: false, cell: ({ row }) => <Delta item={row.original.item} delta={row.original.change.deltaPrior} pct={row.original.change.deltaPriorPct} /> },
      { id: 'py', header: 'Same month last year', meta: { numeric: true }, accessorFn: (r) => r.change.priorYear ?? -Infinity, cell: ({ row }) => formatKpi(row.original.change.priorYear, row.original.item.uom) },
      { id: 'dy', header: 'vs last year', enableSorting: false, cell: ({ row }) => <Delta item={row.original.item} delta={row.original.change.deltaYear} pct={row.original.change.deltaYearPct} /> },
      { id: 'trend', header: 'Last 12 months', enableSorting: false, cell: ({ row }) => <div className="w-24"><Sparkline points={row.original.spark} /></div> },
      { id: 'dir', header: 'Direction', accessorFn: (r) => r.item.direction, cell: ({ getValue }) => <span className="text-xs text-muted">{(getValue() as string).replace(/_/g, ' ')}</span> },
    ],
    [],
  );

  const chosen = rows.find((r) => r.item.code === selected);
  return (
    <>
      <PageHeader title="KPI scorecard" description={`All ${kpis.catalog.length} KPIs for ${formatMonth(month)}. Green means better, red worse, grey is neutral, judged against each KPI's direction.`}>
        <Chips
          label="Scope"
          value={scope}
          onChange={(v) => setScope(v)}
          options={[
            { value: 'filter', label: f.plant ? plantOption : 'Follow plant filter' },
            { value: 'all', label: 'All plants (portfolio)' },
          ]}
        />
      </PageHeader>
      {note && <Notice tone="info">{note}</Notice>}
      <Notice tone="info">
        Showing {plantId === 'ALL_PLANTS' ? 'the ALL_PLANTS portfolio values as published, not a sum of plants' : plantId}. Month: {formatMonth(month)}.
      </Notice>
      <Card>
        <DataTable
          data={rows}
          columns={columns}
          label="KPI scorecard table"
          maxHeight={640}
          onRowClick={(r) => setSelected(r.item.code)}
          empty={<EmptyState title="No KPIs for this selection" hint="Widen the month range or clear the filters." />}
        />
      </Card>
      {chosen && (
        <div className="mt-4">
          <Card title={`${chosen.item.label}: monthly trend`} subtitle={`${chosen.item.definition} Unit ${chosen.item.uom}.${chosen.item.uom === 'QTY' ? ' ' + MIXED_UNIT_QTY_NOTE : ''}`}>
            <KpiTrendChart item={chosen.item} rows={kpis.rows} plantIds={[plantOption, 'ALL_PLANTS']} />
          </Card>
        </div>
      )}
      {!chosen && <p className="mt-3 text-xs text-muted">Select a KPI row to see its monthly trend for the plant and the portfolio.</p>}
    </>
  );
}

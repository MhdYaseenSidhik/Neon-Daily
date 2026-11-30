import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { useDataset } from '../data/useDataset';
import type { ReorderRow } from '../data/types';
import { filterReorder, reorderTotals, sortReorder } from '../data/inventorySelectors';
import { formatDate, formatInr, formatInrFull, formatQty, titleCase } from '../data/format';
import { useFilters, useParam, NavLink } from '../lib/router';
import { DataTable } from '../components/DataTable';
import { Badge, Card, Chips, EmptyState, ErrorState, LoadingBlock, PageHeader, QtyList } from '../components/ui';
import { priorityTone } from '../components/badges';

function Reason({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="max-w-[26rem]">
      <p className={`text-xs text-muted ${open ? '' : 'line-clamp-2'}`}>{text}</p>
      <button type="button" className="min-h-[2rem] text-xs font-medium text-accent hover:underline" aria-expanded={open} onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}>
        {open ? 'Show less' : 'Show more'}
      </button>
    </div>
  );
}

export default function Replenishment() {
  const [f, , clear] = useFilters();
  const [priority, setPriority] = useParam('priority', 'ALL');
  const [shutdown, setShutdown] = useParam('shutdown', 'all');
  const data = useDataset('reorder');

  const columns = useMemo<ColumnDef<ReorderRow, any>[]>(
    () => [
      { accessorKey: 'priority', header: 'Priority', sortingFn: (a, b) => ['HIGH', 'MEDIUM', 'LOW'].indexOf(a.original.priority) - ['HIGH', 'MEDIUM', 'LOW'].indexOf(b.original.priority), cell: ({ getValue }) => <Badge tone={priorityTone(getValue())}>{titleCase(getValue())}</Badge> },
      { accessorKey: 'materialId', header: 'Material', cell: ({ getValue }) => <NavLink to={`/inventory/${getValue()}`} className="font-medium text-accent hover:underline">{getValue()}</NavLink> },
      { accessorKey: 'materialGroup', header: 'Group', cell: ({ getValue }) => titleCase(getValue()) },
      { accessorKey: 'criticality', header: 'Criticality', cell: ({ getValue }) => titleCase(getValue()) },
      { accessorKey: 'recommendedPrDate', header: 'PR date', cell: ({ getValue }) => formatDate(getValue()) },
      { accessorKey: 'recommendedQty', header: 'Recommended qty', meta: { numeric: true }, cell: ({ row }) => formatQty(row.original.recommendedQty, row.original.uom) },
      { accessorKey: 'availableQty', header: 'Available', meta: { numeric: true }, cell: ({ row }) => formatQty(row.original.availableQty, row.original.uom) },
      { accessorKey: 'openPrQty', header: 'Open PR', meta: { numeric: true }, cell: ({ row }) => formatQty(row.original.openPrQty, row.original.uom) },
      { accessorKey: 'openPoQty', header: 'Open PO', meta: { numeric: true }, cell: ({ row }) => formatQty(row.original.openPoQty, row.original.uom) },
      { accessorKey: 'reorderPointQty', header: 'Reorder point', meta: { numeric: true }, cell: ({ row }) => formatQty(row.original.reorderPointQty, row.original.uom, 0) },
      { accessorKey: 'estimatedValueInr', header: 'Value (INR)', meta: { numeric: true }, cell: ({ row }) => <span title={formatInrFull(row.original.estimatedValueInr)}>{formatInr(row.original.estimatedValueInr)}</span> },
      { accessorKey: 'shutdownId', header: 'Shutdown', cell: ({ getValue }) => (getValue() ? <Badge tone="info">Shutdown-linked {getValue()}</Badge> : <span className="text-faint">–</span>) },
      { accessorKey: 'reason', header: 'Reason', enableSorting: false, cell: ({ getValue }) => <Reason text={getValue()} /> },
    ],
    [],
  );

  if (data.status === 'loading') return (<><PageHeader title="Replenishment" /><LoadingBlock rows={1} /></>);
  if (data.status === 'error') return <ErrorState message={data.error} onRetry={data.retry} />;

  const base = filterReorder(data.data.rows, f);
  const rows = sortReorder(base.filter((r) => (priority === 'ALL' || r.priority === priority) && (shutdown === 'all' || (shutdown === 'linked' ? !!r.shutdownId : !r.shutdownId))));
  const t = reorderTotals(rows);
  return (
    <>
      <PageHeader title="Replenishment" description={`Reorder recommendations as of ${formatDate(data.data.asOf)}, by priority. Quantities are per unit of measure.`}>
        <Chips label="Priority" value={priority} onChange={setPriority} options={[{ value: 'ALL', label: 'All priorities' }, { value: 'HIGH', label: 'High' }, { value: 'MEDIUM', label: 'Medium' }, { value: 'LOW', label: 'Low' }]} />
        <Chips label="Shutdown" value={shutdown} onChange={setShutdown} options={[{ value: 'all', label: 'All' }, { value: 'linked', label: 'Shutdown-linked' }, { value: 'other', label: 'Not linked' }]} />
      </PageHeader>
      <section aria-label="Totals" className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card title="Recommendations"><p className="num text-2xl font-semibold">{rows.length}</p><p className="mt-1 text-xs text-muted">High {t.byPriority.HIGH ?? 0} · Medium {t.byPriority.MEDIUM ?? 0} · Low {t.byPriority.LOW ?? 0}</p></Card>
        <Card title="Recommended quantity"><QtyList qty={t.qtyByUom} format={(n, u) => formatQty(n, u)} /><p className="mt-1 text-xs text-muted">Per unit, never added across units</p></Card>
        <Card title="Estimated value (INR)"><p className="num text-2xl font-semibold" title={formatInrFull(t.valueInr)}>{formatInr(t.valueInr)}</p><p className="mt-1 text-xs text-muted">Secondary measure</p></Card>
        <Card title="Shutdown-linked"><p className="num text-2xl font-semibold">{t.shutdownLinked}</p><p className="mt-1 text-xs text-muted">with a shutdown id</p></Card>
      </section>
      <Card>
        <DataTable
          data={rows}
          columns={columns}
          label="Reorder recommendations"
          initialSort={[]}
          empty={<EmptyState title="No recommendations match" hint="Reorder recommendations appear here when the filters allow at least one." action={<button type="button" className="btn mt-2" onClick={() => { clear(); setPriority('ALL'); setShutdown('all'); }}>Clear filters</button>} />}
        />
      </Card>
    </>
  );
}

import { useMemo } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { MaterialRow } from '../data/types';
import { formatInr, formatInrFull, formatNumber, formatQty, titleCase } from '../data/format';
import { DataTable } from './DataTable';
import { Badge, EmptyState } from './ui';
import { critTone, statusTone } from './badges';

export function MaterialList({ rows, onOpen, onClear }: { rows: MaterialRow[]; onOpen: (id: string) => void; onClear?: () => void }) {
  const columns = useMemo<ColumnDef<MaterialRow, any>[]>(
    () => [
      { accessorKey: 'materialId', header: 'Material', cell: ({ row }) => (
        <div className="min-w-[10rem]">
          <p className="font-medium text-accent">{row.original.materialId}</p>
          <p className="max-w-[16rem] truncate text-xs text-muted">{row.original.description}</p>
        </div>
      ) },
      { accessorKey: 'materialType', header: 'Type' },
      { accessorKey: 'criticality', header: 'Criticality', cell: ({ getValue }) => <Badge tone={critTone(getValue())}>{titleCase(getValue())}</Badge> },
      { id: 'abc', header: 'ABC / XYZ', accessorFn: (r) => `${r.abcClass}/${r.xyzClass}` },
      { accessorKey: 'inventoryStatus', header: 'Status', cell: ({ getValue }) => <Badge tone={statusTone(getValue())}>{titleCase(getValue())}</Badge> },
      { accessorKey: 'availableQty', header: 'Available', meta: { numeric: true }, cell: ({ row }) => formatQty(row.original.availableQty, row.original.uom) },
      { accessorKey: 'safetyStockQty', header: 'Safety stock', meta: { numeric: true }, cell: ({ row }) => formatQty(row.original.safetyStockQty, row.original.uom) },
      { accessorKey: 'reorderPointQty', header: 'Reorder point', meta: { numeric: true }, cell: ({ row }) => formatQty(row.original.reorderPointQty, row.original.uom) },
      { accessorKey: 'maxStockQty', header: 'Max stock', meta: { numeric: true }, cell: ({ row }) => formatQty(row.original.maxStockQty, row.original.uom) },
      { accessorKey: 'trailing12mDemandQty', header: 'T12M demand', meta: { numeric: true }, cell: ({ row }) => formatQty(row.original.trailing12mDemandQty, row.original.uom) },
      { accessorKey: 'daysOnHand', header: 'Days on hand', meta: { numeric: true }, cell: ({ getValue }) => formatNumber(getValue(), 1) },
      { accessorKey: 'valueInr', header: 'Value (INR)', meta: { numeric: true }, cell: ({ row }) => <span title={formatInrFull(row.original.valueInr)}>{formatInr(row.original.valueInr)}</span> },
    ],
    [],
  );
  return (
    <DataTable
      data={rows}
      columns={columns}
      label="Materials"
      onRowClick={(r) => onOpen(r.materialId)}
      initialSort={[{ id: 'valueInr', desc: true }]}
      empty={
        <EmptyState
          title="No materials match the current filters"
          hint="Materials appear here once the filters allow at least one."
          action={onClear && <button type="button" className="btn mt-2" onClick={onClear}>Clear filters</button>}
        />
      }
    />
  );
}

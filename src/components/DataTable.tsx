import { useRef, useState, type ReactNode } from 'react';
import { flexRender, getCoreRowModel, getSortedRowModel, useReactTable, type ColumnDef, type SortingState } from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';

interface Props<T> {
  data: T[];
  columns: ColumnDef<T, any>[];
  empty: ReactNode;
  maxHeight?: number;
  initialSort?: SortingState;
  onRowClick?: (row: T) => void;
  label: string;
}

const ROW_H = 44;

/** Sortable table with a sticky header and row virtualisation. Numeric columns carry meta.numeric. */
export function DataTable<T>({ data, columns, empty, maxHeight = 520, initialSort = [], onRowClick, label }: Props<T>) {
  const [sorting, setSorting] = useState<SortingState>(initialSort);
  const table = useReactTable({ data, columns, state: { sorting }, onSortingChange: setSorting, getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel() });
  const rows = table.getRowModel().rows;
  const parent = useRef<HTMLDivElement>(null);
  const virt = useVirtualizer({ count: rows.length, getScrollElement: () => parent.current, estimateSize: () => ROW_H, overscan: 12 });
  if (!rows.length) return <>{empty}</>;
  const measured = virt.getVirtualItems();
  // Before the scroll container has a measured height (first paint, no-layout environments) show the first rows.
  const items = measured.length ? measured : rows.slice(0, 40).map((_, index) => ({ index, start: index * ROW_H, end: (index + 1) * ROW_H }));
  const top = items.length ? items[0].start : 0;
  const bottom = items.length ? Math.max(0, virt.getTotalSize() - items[items.length - 1].end) : 0;
  const cols = table.getVisibleLeafColumns().length;
  return (
    <div ref={parent} className="overflow-auto rounded-sm border border-line" style={{ maxHeight }} tabIndex={0} role="region" aria-label={label}>
      <table className="w-full border-collapse text-sm">
        <thead>
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {hg.headers.map((h) => {
                const numeric = (h.column.columnDef.meta as { numeric?: boolean } | undefined)?.numeric;
                const sorted = h.column.getIsSorted();
                return (
                  <th key={h.id} className={`th whitespace-nowrap ${numeric ? 'text-right' : ''}`} aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'}>
                    {h.column.getCanSort() ? (
                      <button type="button" className={`inline-flex min-h-[2.5rem] min-w-[2.5rem] items-center gap-1 uppercase tracking-wide ${numeric ? 'flex-row-reverse' : ''}`} onClick={h.column.getToggleSortingHandler()}>
                        {flexRender(h.column.columnDef.header, h.getContext())}
                        {sorted === 'asc' ? <ArrowUp size={14} aria-hidden="true" /> : sorted === 'desc' ? <ArrowDown size={14} aria-hidden="true" /> : <ChevronsUpDown size={14} className="text-faint" aria-hidden="true" />}
                      </button>
                    ) : (
                      flexRender(h.column.columnDef.header, h.getContext())
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {top > 0 && (
            <tr aria-hidden="true">
              <td colSpan={cols} style={{ height: top, padding: 0 }} />
            </tr>
          )}
          {items.map((vi) => {
            const row = rows[vi.index];
            return (
              <tr
                key={row.id}
                style={{ height: ROW_H }}
                className={onRowClick ? 'cursor-pointer hover:bg-surface-2' : 'hover:bg-surface-2'}
                onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                onKeyDown={onRowClick ? (e) => (e.key === 'Enter' ? onRowClick(row.original) : undefined) : undefined}
                tabIndex={onRowClick ? 0 : undefined}
              >
                {row.getVisibleCells().map((cell) => {
                  const numeric = (cell.column.columnDef.meta as { numeric?: boolean } | undefined)?.numeric;
                  return (
                    <td key={cell.id} className={`td ${numeric ? 'num text-right' : ''}`}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  );
                })}
              </tr>
            );
          })}
          {bottom > 0 && (
            <tr aria-hidden="true">
              <td colSpan={cols} style={{ height: bottom, padding: 0 }} />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

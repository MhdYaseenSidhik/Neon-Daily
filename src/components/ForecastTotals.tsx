import { useMemo } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Forecast } from '../data/types';
import type { Filters } from '../data/filters';
import { totalsBy, totalsByUom, totalsFor, horizonMonths } from '../data/forecastSelectors';
import { formatDate, formatQty, titleCase } from '../data/format';
import { DataTable } from './DataTable';
import { Card, EmptyState, QtyList } from './ui';
import { NavLink } from '../lib/router';
import { horizonEnd } from '../data/forecastSelectors';

/** Horizon totals: plant per unit, then per material group / type, then per material. All are the published `totals` rows. */
export function ForecastTotals({ f, days, filters }: { f: Forecast; days: number; filters: Filters }) {
  const rows = useMemo(() => totalsFor(f, days, filters), [f, days, filters]);
  const perUnit = totalsByUom(rows);
  const byGroup = totalsBy(rows, 'materialGroup');
  const byType = totalsBy(rows, 'materialType');
  const from = f.forecastFrom ?? '';
  const columns = useMemo<ColumnDef<(typeof rows)[number], any>[]>(
    () => [
      { accessorKey: 'materialId', header: 'Material', cell: ({ getValue }) => <NavLink to={`/inventory/${getValue()}`} className="font-medium text-accent hover:underline">{getValue()}</NavLink> },
      { accessorKey: 'materialGroup', header: 'Group', cell: ({ getValue }) => titleCase(getValue()) },
      { accessorKey: 'materialType', header: 'Type' },
      { accessorKey: 'predicted', header: `Forecast, ${days} days`, meta: { numeric: true }, cell: ({ row }) => formatQty(row.original.predicted, row.original.uom) },
    ],
    [days],
  );
  return (
    <div className="grid grid-cols-1 gap-4">
      <Card title={`Plant total, next ${days} days (${horizonMonths(days)} months)`} subtitle={`${formatDate(from)} to ${formatDate(horizonEnd(from, days))}. One total per unit of measure; units are never added together.`}>
        {rows.length === 0 ? (
          <EmptyState title="No forecast rows for these filters" hint="Totals appear here when the plant, type and group filters allow at least one material." />
        ) : (
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {Object.entries(perUnit).sort().map(([u, v]) => (
              <div key={u} className="rounded-sm bg-surface-2 p-3" data-testid={`total-${u}`}>
                <dt className="text-xs text-muted">Total in {u}</dt>
                <dd className="num mt-1 text-xl font-semibold text-ink sm:text-2xl">{formatQty(v, u)}</dd>
              </div>
            ))}
          </dl>
        )}
      </Card>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="By material group" subtitle="Sum of the material totals of each group, in the group's unit">
          <GroupList items={byGroup} fmt={titleCase} />
        </Card>
        <Card title="By material type" subtitle="Split per unit so no units are added together">
          <GroupList items={byType} fmt={(k) => k} />
        </Card>
      </div>
      <Card title="By material">
        <DataTable data={rows} columns={columns} label="Forecast totals per material" maxHeight={420} initialSort={[{ id: 'predicted', desc: true }]} empty={<EmptyState title="No materials" />} />
      </Card>
    </div>
  );
}

function GroupList({ items, fmt }: { items: ReturnType<typeof totalsBy>; fmt: (k: string) => string }) {
  if (!items.length) return <EmptyState title="Nothing to show" />;
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs uppercase tracking-wide text-muted">
          <th className="py-2 pr-3 font-semibold">Name</th>
          <th className="py-2 pr-3 text-right font-semibold">Materials</th>
          <th className="py-2 text-right font-semibold">Forecast</th>
        </tr>
      </thead>
      <tbody>
        {items.map((g) => (
          <tr key={`${g.key}|${g.uom}`} className="border-t border-line">
            <td className="py-2 pr-3">{fmt(g.key)}</td>
            <td className="num py-2 pr-3 text-right">{g.materials}</td>
            <td className="num py-2 text-right">{formatQty(g.predicted, g.uom)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export { QtyList };

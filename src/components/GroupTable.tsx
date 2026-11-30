import type { GroupRow } from '../data/inventorySelectors';
import { formatInr, formatInrFull, formatNumber, formatQty, titleCase } from '../data/format';
import { EmptyState } from './ui';

export function GroupTable({ rows, onOpen }: { rows: GroupRow[]; onOpen: (group: string) => void }) {
  if (!rows.length) return <EmptyState title="No material groups match the current filters" hint="Groups appear here once the filters allow at least one." />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-muted">
            <th className="py-2 pr-3 font-semibold">Material group</th>
            <th className="py-2 pr-3 text-right font-semibold">Materials</th>
            <th className="py-2 pr-3 text-right font-semibold">Available qty (group unit)</th>
            <th className="py-2 pr-3 text-right font-semibold">Days on hand (min–max)</th>
            <th className="py-2 text-right font-semibold">Value</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((g) => (
            <tr key={g.group} className="border-t border-line">
              <td className="py-2 pr-3">
                <button type="button" className="min-h-[2.5rem] min-w-[2.5rem] font-medium text-accent hover:underline" onClick={() => onOpen(g.group)}>
                  {titleCase(g.group)}
                </button>
              </td>
              <td className="num py-2 pr-3 text-right">{g.materials}</td>
              <td className="num py-2 pr-3 text-right">{formatQty(g.availableQty, g.uom)}</td>
              <td className="num py-2 pr-3 text-right">
                {g.minDaysOnHand == null ? '–' : `${formatNumber(g.minDaysOnHand, 1)} – ${formatNumber(g.maxDaysOnHand, 1)}`}
              </td>
              <td className="num py-2 text-right" title={formatInrFull(g.valueInr)}>
                {formatInr(g.valueInr)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

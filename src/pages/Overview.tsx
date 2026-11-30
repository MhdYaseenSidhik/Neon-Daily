import { useCore } from '../data/CoreContext';
import { useDataset } from '../data/useDataset';
import { catalogByCode, kpiChange, kpiNotFilteredNote, kpiPlantId, kpiSeries } from '../data/kpiSelectors';
import { filterMaterials, filterReorder, highPriorityReorders, qtyByUom, statusCounts, stockAlerts } from '../data/inventorySelectors';
import { hasMaterialFilter } from '../data/filters';
import { formatDate, formatInr, formatQty, titleCase } from '../data/format';
import { useFilters } from '../lib/router';
import { KpiTile } from '../components/Kpi';
import { Badge, Card, ErrorState, LoadingBlock, Notice, PageHeader, QtyList } from '../components/ui';
import { critTone, statusTone } from '../components/badges';
import { NavLink } from '../lib/router';

const TILES = [
  'GROSS_INVENTORY_QTY',
  'GROSS_INVENTORY_VALUE_INR',
  'DAYS_ON_HAND',
  'INVENTORY_TURNOVER',
  'CRITICAL_SPARE_AVAILABILITY_PCT',
  'STOCKOUT_LINES',
  'NON_MOVING_VALUE_INR',
  'SLOW_MOVING_VALUE_INR',
  'OBSOLETE_VALUE_INR',
];

export default function Overview() {
  const { manifest, kpis } = useCore();
  const [f] = useFilters();
  const materials = useDataset('materials');
  const reorder = useDataset('reorder');
  const plantId = kpiPlantId(f);
  const cat = catalogByCode(kpis.catalog);
  const note = kpiNotFilteredNote(f);
  const scope = plantId === 'ALL_PLANTS' ? 'All plants (portfolio)' : plantId;

  return (
    <>
      <PageHeader title="Overview" description="Inventory position of the plant, quantity first. Each tile compares the latest month with the month before." />
      {note && <Notice tone="info">{note}</Notice>}
      {plantId === 'ALL_PLANTS' && <Notice tone="info">All plants shows the portfolio values published in kpis.json (ALL_PLANTS); they are not a sum of plants. Pick a plant for its own figures.</Notice>}
      <section aria-label="Key figures" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TILES.map((code) => {
          const item = cat.get(code);
          if (!item) return null;
          const series = kpiSeries(kpis.rows, plantId, code);
          return <KpiTile key={code} item={item} change={kpiChange(series)} trend={series} scopeLabel={scope} asOf={manifest.asOf} />;
        })}
      </section>
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {materials.status === 'loading' && <LoadingBlock rows={1} />}
        {materials.status === 'error' && <ErrorState message={materials.error} onRetry={materials.retry} />}
        {materials.status === 'ready' && (() => {
          const rows = filterMaterials(materials.data.rows, f);
          const counts = statusCounts(rows);
          const alerts = stockAlerts(rows);
          return (
            <>
              <Card title="Stock position" subtitle={`Snapshot at ${formatDate(materials.data.asOf)} · ${rows.length} materials in scope`}>
                <dl className="grid grid-cols-3 gap-3">
                  {['NORMAL', 'UNDERSTOCK', 'CRITICAL_SHORTAGE'].map((s) => (
                    <div key={s} className="rounded-sm bg-surface-2 p-3">
                      <dt className="text-xs text-muted">{titleCase(s)}</dt>
                      <dd className="num mt-1 text-xl font-semibold text-ink">{counts[s] ?? 0}</dd>
                    </div>
                  ))}
                </dl>
                <h3 className="mb-2 mt-4 text-sm font-semibold text-ink">Available quantity by unit</h3>
                <QtyList qty={qtyByUom(rows)} format={(n, u) => formatQty(n, u)} />
                <p className="mt-2 text-xs text-muted">Units are shown separately: EA, SET and L are never added together.</p>
              </Card>
              <Card title="Stock alerts" subtitle="Shortage and understock, most critical first">
                {alerts.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted">No materials are in shortage or understock for these filters.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {alerts.map((m) => (
                      <li key={m.materialId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <div className="min-w-0">
                          <NavLink to={`/inventory/${m.materialId}`} className="font-medium text-accent hover:underline">
                            {m.materialId}
                          </NavLink>
                          <p className="truncate text-xs text-muted">{m.description}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={critTone(m.criticality)}>{titleCase(m.criticality)}</Badge>
                          <Badge tone={statusTone(m.inventoryStatus)}>{titleCase(m.inventoryStatus)}</Badge>
                          <span className="num text-xs text-muted">{formatQty(m.availableQty, m.uom)}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </>
          );
        })()}
      </div>
      <div className="mt-4">
        {reorder.status === 'loading' && <LoadingBlock rows={0} />}
        {reorder.status === 'error' && <ErrorState message={reorder.error} onRetry={reorder.retry} />}
        {reorder.status === 'ready' && (() => {
          const rows = highPriorityReorders(filterReorder(reorder.data.rows, f));
          return (
            <Card title="High-priority reorders" subtitle="Recommended purchase requisitions, earliest PR date first" actions={<NavLink to="/replenishment" className="text-sm font-medium text-accent hover:underline">All recommendations</NavLink>}>
              {rows.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted">No high-priority reorders for these filters.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {rows.map((r) => (
                    <li key={r.recommendationId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <div className="min-w-0">
                        <NavLink to={`/inventory/${r.materialId}`} className="font-medium text-accent hover:underline">
                          {r.materialId}
                        </NavLink>
                        <p className="text-xs text-muted">
                          {titleCase(r.materialGroup)} · PR by {formatDate(r.recommendedPrDate)}
                          {r.shutdownId ? ` · shutdown ${r.shutdownId}` : ''}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="num text-sm font-semibold text-ink">{formatQty(r.recommendedQty, r.uom)}</p>
                        <p className="num text-xs text-muted" title={`${r.estimatedValueInr}`}>
                          {formatInr(r.estimatedValueInr)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })()}
      </div>
      {hasMaterialFilter(f) && <span className="sr-only">Material filter active</span>}
    </>
  );
}

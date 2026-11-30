import { useDataset } from '../data/useDataset';
import type { MaterialRow } from '../data/types';
import { EMPTY_FILTERS } from '../data/filters';
import { formatDate, formatInr, formatInrFull, formatNumber, formatQty, titleCase } from '../data/format';
import { Badge, Card, EmptyState, ErrorState, LoadingBlock, PageHeader } from '../components/ui';
import { Breadcrumb } from '../components/Breadcrumb';
import { critTone, priorityTone, statusTone } from '../components/badges';
import { useCore } from '../data/CoreContext';
import { MaterialCharts } from '../components/MaterialCharts';

export default function MaterialDetail({ materialId, materials, onBack }: { materialId: string; materials: MaterialRow[]; onBack: () => void }) {
  const { manifest } = useCore();
  const reorder = useDataset('reorder');
  const m = materials.find((x) => x.materialId === materialId);
  if (!m) {
    return (
      <>
        <Breadcrumb items={[{ text: 'Inventory health', onClick: onBack }, { text: materialId, current: true }]} />
        <Card>
          <EmptyState title={`Material ${materialId} is not in materials.json`} hint="It may be out of the plant scope." action={<button type="button" className="btn mt-2" onClick={onBack}>Back to inventory</button>} />
        </Card>
      </>
    );
  }
  const rec = reorder.status === 'ready' ? reorder.data.rows.filter((r) => r.materialId === materialId) : [];
  return (
    <>
      <Breadcrumb items={[{ text: m.plantId, onClick: onBack }, { text: titleCase(m.materialGroup), onClick: onBack }, { text: m.materialId, current: true }]} />
      <PageHeader title={`${m.materialId}: ${m.description}`} description={`${titleCase(m.materialGroup)} · ${m.materialType} · unit ${m.uom} · data as of ${formatDate(manifest.asOf)}`}>
        <Badge tone={critTone(m.criticality)}>{titleCase(m.criticality)}</Badge>
        <Badge tone={statusTone(m.inventoryStatus)}>{titleCase(m.inventoryStatus)}</Badge>
      </PageHeader>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Stock and classification">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            {[
              ['Available', formatQty(m.availableQty, m.uom)],
              ['Value', formatInr(m.valueInr), formatInrFull(m.valueInr)],
              ['Safety stock', formatQty(m.safetyStockQty, m.uom)],
              ['Reorder point', formatQty(m.reorderPointQty, m.uom)],
              ['Max stock', formatQty(m.maxStockQty, m.uom)],
              ['Demand, trailing 12 months', formatQty(m.trailing12mDemandQty, m.uom)],
              ['Days on hand', formatNumber(m.daysOnHand, 1)],
              ['Days since last consumption', formatNumber(m.daysSinceLastConsumption, 0)],
              ['ABC / XYZ class', `${m.abcClass} / ${m.xyzClass}`],
              ['Movement class', titleCase(m.movementClass)],
            ].map(([k, v, t]) => (
              <div key={k}>
                <dt className="text-xs text-muted">{k}</dt>
                <dd className="num font-medium text-ink" title={t}>
                  {v}
                </dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card title="Reorder recommendation">
          {reorder.status === 'loading' && <LoadingBlock rows={0} />}
          {reorder.status === 'error' && <ErrorState message={reorder.error} onRetry={reorder.retry} />}
          {reorder.status === 'ready' &&
            (rec.length === 0 ? (
              <EmptyState title="No open recommendation" hint="This material has no reorder recommendation in reorder.json." />
            ) : (
              rec.map((r) => (
                <div key={r.recommendationId} className="space-y-2 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={priorityTone(r.priority)}>{titleCase(r.priority)} priority</Badge>
                    {r.shutdownId && <Badge tone="info">Shutdown {r.shutdownId}</Badge>}
                  </div>
                  <p className="num">
                    PR by <strong>{formatDate(r.recommendedPrDate)}</strong> for <strong>{formatQty(r.recommendedQty, r.uom)}</strong> ({formatInr(r.estimatedValueInr)})
                  </p>
                  <p className="text-muted">{r.reason}</p>
                </div>
              ))
            ))}
        </Card>
      </div>
      <MaterialCharts materialId={m.materialId} uom={m.uom} filters={EMPTY_FILTERS} />
    </>
  );
}

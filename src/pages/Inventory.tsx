import { useCore } from '../data/CoreContext';
import { useDataset } from '../data/useDataset';
import { filterMaterials, filterSummary, groupRows } from '../data/inventorySelectors';
import { hasMaterialFilter } from '../data/filters';
import { formatDate, titleCase } from '../data/format';
import { useFilters, useRouter } from '../lib/router';
import { BreakdownPanel } from '../components/BreakdownPanel';
import { GroupTable } from '../components/GroupTable';
import { MaterialList } from '../components/MaterialList';
import { Card, ErrorState, LoadingBlock, PageHeader } from '../components/ui';
import { Breadcrumb } from '../components/Breadcrumb';
import MaterialDetail from './MaterialDetail';

export default function Inventory({ materialId }: { materialId?: string }) {
  const { dims } = useCore();
  const [f, setF, clear] = useFilters();
  const { navigate, loc } = useRouter();
  const summary = useDataset('inventory_summary');
  const materials = useDataset('materials');
  const back = (path: string, patch: Partial<typeof f> = {}) => {
    const p = new URLSearchParams(loc.params);
    for (const [k, v] of Object.entries(patch)) (v ? p.set(k, v as string) : p.delete(k));
    navigate(path, p);
  };

  if (summary.status === 'loading' || materials.status === 'loading') return (<><PageHeader title="Inventory health" /><LoadingBlock /></>);
  if (summary.status === 'error') return <ErrorState message={summary.error} onRetry={summary.retry} />;
  if (materials.status === 'error') return <ErrorState message={materials.error} onRetry={materials.retry} />;

  if (materialId) return <MaterialDetail materialId={materialId} materials={materials.data.rows} onBack={() => back('/inventory')} />;

  const sRows = filterSummary(summary.data.rows, f);
  const mRows = filterMaterials(materials.data.rows, f);
  const groups = groupRows(sRows, mRows);
  const plant = f.plant || dims.plants[0]?.plantId || '';
  const crumbs = [
    { label: 'Plant', onClick: f.group ? () => setF({ group: '' }) : undefined, current: !f.group, text: plant },
    ...(f.group ? [{ label: 'Group', current: true, text: titleCase(f.group) }] : []),
  ];

  return (
    <>
      <PageHeader title="Inventory health" description={`Composition of stock at ${formatDate(summary.data.asOf)}. Quantity is per unit of measure; value in INR is secondary.`} />
      <Breadcrumb items={crumbs.map((c) => ({ text: c.text, onClick: c.onClick, current: c.current }))} />
      <Card title={f.group ? `Materials in ${titleCase(f.group)}` : 'Material groups'} subtitle={f.group ? 'Select a material for its detail.' : 'Select a group to list its materials.'} className="mb-4">
        {f.group ? <MaterialList rows={mRows} onOpen={(id) => back(`/inventory/${id}`)} onClear={clear} /> : <GroupTable rows={groups} onOpen={(g) => setF({ group: g })} />}
        {hasMaterialFilter(f) && mRows.length === 0 && <p className="mt-2 text-xs text-muted">Filters leave no materials.</p>}
      </Card>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {(['materialType', 'movementClass', 'inventoryStatus', 'criticality', 'abcClass'] as const).map((by) => (
          <BreakdownPanel key={by} rows={sRows} by={by} />
        ))}
      </div>
    </>
  );
}

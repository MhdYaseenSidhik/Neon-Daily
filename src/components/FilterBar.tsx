import { FilterX } from 'lucide-react';
import { useCore } from '../data/CoreContext';
import { kpiMonths } from '../data/kpiSelectors';
import { DEFAULT_PLANT } from '../data/filters';
import { formatMonth, titleCase } from '../data/format';
import { useFilters } from '../lib/router';
import { SelectField } from './ui';

/** Global filters; they live in the URL query string. Screens apply the ones that make sense for them. */
export function FilterBar() {
  const { dims, kpis } = useCore();
  const [f, set, clear] = useFilters();
  const months = kpiMonths(kpis.rows);
  const active = Object.entries(f).some(([k, v]) => (k === 'plant' ? v !== DEFAULT_PLANT : Boolean(v)));
  return (
    <form className="card mb-6 flex flex-wrap items-end gap-3 p-3" aria-label="Global filters" onSubmit={(e) => e.preventDefault()}>
      <SelectField label="Plant" value={f.plant} onChange={(v) => set({ plant: v })}>
        <option value="">All plants</option>
        {dims.plants.map((p) => (
          <option key={p.plantId} value={p.plantId}>
            {p.plantId}
          </option>
        ))}
      </SelectField>
      <SelectField label="Material type" value={f.type} onChange={(v) => set({ type: v })}>
        <option value="">All types</option>
        {dims.materialTypes.map((t) => (
          <option key={t.code} value={t.code}>
            {t.code}
          </option>
        ))}
      </SelectField>
      <SelectField label="Material group" value={f.group} onChange={(v) => set({ group: v })}>
        <option value="">All groups</option>
        {dims.materialGroups.map((g) => (
          <option key={g.code} value={g.code}>
            {g.name}
            {g.uom ? ` (${g.uom})` : ''}
          </option>
        ))}
      </SelectField>
      <SelectField label="Criticality" value={f.crit} onChange={(v) => set({ crit: v })}>
        <option value="">All criticality</option>
        {dims.criticality.map((c) => (
          <option key={c.code} value={c.code}>
            {c.name}
          </option>
        ))}
      </SelectField>
      <SelectField label="Month from" value={f.from} onChange={(v) => set({ from: v })}>
        <option value="">First month</option>
        {months.map((m) => (
          <option key={m} value={m}>
            {formatMonth(m)}
          </option>
        ))}
      </SelectField>
      <SelectField label="Month to" value={f.to} onChange={(v) => set({ to: v })}>
        <option value="">Latest month</option>
        {months.map((m) => (
          <option key={m} value={m}>
            {formatMonth(m)}
          </option>
        ))}
      </SelectField>
      <button type="button" className="btn" onClick={clear} disabled={!active} aria-label="Clear all filters">
        <FilterX size={16} aria-hidden="true" /> Clear
      </button>
      <span className="sr-only">{titleCase('filters')}</span>
    </form>
  );
}

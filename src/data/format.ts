const inr = (n: number, digits = 2) => n.toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits });

/** Indian lakh / crore: ₹1.25 Cr, ₹4.30 L; below a lakh the full figure with Indian grouping. */
export function formatInr(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '–';
  const sign = value < 0 ? '-' : '';
  const a = Math.abs(value);
  if (a >= 1e7) return `${sign}₹${inr(a / 1e7)} Cr`;
  if (a >= 1e5) return `${sign}₹${inr(a / 1e5)} L`;
  return `${sign}₹${inr(a, 0)}`;
}
export function formatInrFull(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '–';
  return `₹${inr(value, 2)}`;
}
export function formatNumber(value: number | null | undefined, digits = 0): string {
  if (value == null || Number.isNaN(value)) return '–';
  return inr(value, digits);
}
/** Quantity with its unit of measure. */
export function formatQty(value: number | null | undefined, uom?: string | null, digits = 0): string {
  if (value == null || Number.isNaN(value)) return '–';
  return uom ? `${inr(value, digits)} ${uom}` : inr(value, digits);
}
/** Percent with one decimal. `value` is already a percentage (e.g. 12.3). */
export function formatPct(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '–';
  return `${inr(value, 1)}%`;
}
/** A ratio (0.16) as a percentage with one decimal. */
export function formatRatioPct(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '–';
  return formatPct(value * 100);
}

/** Format a KPI value from its catalog unit. */
export function formatKpi(value: number | null | undefined, uom: string): string {
  if (value == null) return '–';
  switch (uom) {
    case 'INR':
      return formatInr(value);
    case 'PCT':
      return formatPct(value);
    case 'DAYS':
      return `${inr(value, 1)} d`;
    case 'RATIO':
      return inr(value, 2);
    default:
      return inr(value, 0);
  }
}
export function kpiFullValue(value: number | null | undefined, uom: string): string {
  if (value == null) return '–';
  return uom === 'INR' ? formatInrFull(value) : formatKpi(value, uom);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function formatMonth(m: string): string {
  const [y, mm] = m.split('-');
  return `${MONTHS[Number(mm) - 1]} ${y}`;
}
export function formatDate(d: string): string {
  const [y, m, day] = d.split('-');
  return `${Number(day)} ${MONTHS[Number(m) - 1]} ${y}`;
}
export function titleCase(code: string): string {
  if (/^ZSP[NR]$/.test(code)) return code; // material type codes stay upper case
  return code
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/** Caption for a KPI whose source unit is the bare QTY: the source adds quantities across units. */
export const MIXED_UNIT_QTY_NOTE =
  'Source quantity KPI: published as one figure across units (EA, SET, L), so it is not additive. Read per-unit quantities on Inventory health.';

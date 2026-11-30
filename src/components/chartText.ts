import type { EChartsOption } from 'echarts';

/** Text alternative for a chart, derived from the same option that draws it, so it can never disagree with it. */
export interface ChartText {
  summary: string;
  columns: string[];
  rows: string[][];
  kind: 'values' | 'stats';
}

type Pt = number | null | string | [unknown, unknown] | { value?: unknown };

const MAX_ROWS = 60;
const fmt = (v: number) => v.toLocaleString('en-IN', { maximumFractionDigits: 1 });

function yOf(p: Pt): number | null {
  if (p == null) return null;
  if (Array.isArray(p)) return typeof p[1] === 'number' ? p[1] : null;
  if (typeof p === 'object') {
    const v = (p as { value?: unknown }).value;
    if (Array.isArray(v)) return typeof v[1] === 'number' ? v[1] : null;
    return typeof v === 'number' ? v : null;
  }
  return typeof p === 'number' ? p : null;
}
const xOf = (p: Pt): string => (Array.isArray(p) ? String(p[0]) : '');

function arr<T>(v: T | T[] | undefined): T[] {
  return v == null ? [] : Array.isArray(v) ? v : [v];
}

export function chartText(option: EChartsOption, label: string): ChartText {
  const series = (arr(option.series) as Array<{ name?: string; data?: Pt[]; silent?: boolean; type?: string }>).filter(
    (s) => !s.silent && Array.isArray(s.data) && s.name,
  );
  const axes = [...arr(option.xAxis), ...arr(option.yAxis)] as Array<{ type?: string; data?: unknown[] }>;
  const cats = axes.find((a) => a.type === 'category' && Array.isArray(a.data))?.data?.map(String);
  const names = series.map((s) => s.name as string);
  if (!series.length) return { summary: `${label}. No data points.`, columns: [], rows: [], kind: 'values' };

  if (cats) {
    const rows = cats.map((c, i) => [c, ...series.map((s) => { const v = yOf((s.data as Pt[])[i]); return v == null ? '–' : fmt(v); })]);
    return {
      summary: `${label}. ${cats.length} categories from ${cats[0]} to ${cats[cats.length - 1]}; ${names.join(', ')}.`,
      columns: ['Category', ...names],
      rows: rows.slice(0, MAX_ROWS),
      kind: 'values',
    };
  }
  const rows = series.map((s) => {
    const pts = (s.data as Pt[]).map((p) => ({ x: xOf(p), y: yOf(p) })).filter((p): p is { x: string; y: number } => p.y != null);
    if (!pts.length) return [s.name as string, '0', '–', '–', '–', '–', '–'];
    const ys = pts.map((p) => p.y);
    const min = Math.min(...ys), max = Math.max(...ys), mean = ys.reduce((a, b) => a + b, 0) / ys.length;
    const last = pts[pts.length - 1];
    return [s.name as string, String(pts.length), `${pts[0].x.slice(0, 10)} to ${last.x.slice(0, 10)}`, fmt(min), fmt(max), fmt(mean), `${fmt(last.y)} on ${last.x.slice(0, 10)}`];
  });
  const first = rows[0];
  return {
    summary: `${label}. ${names.length} series: ${names.join(', ')}. ${first[0]} covers ${first[2]}, lowest ${first[3]}, highest ${first[4]}, latest ${first[6]}.`,
    columns: ['Series', 'Points', 'Period', 'Lowest', 'Highest', 'Average', 'Latest'],
    rows,
    kind: 'stats',
  };
}

import { useId } from 'react';
import type { ChartText } from './chartText';

/** "View as table": the chart's data as text, for screen readers and keyboard users. */
export function ChartTable({ text }: { text: ChartText }) {
  const id = useId();
  if (!text.rows.length) return null;
  return (
    <details className="group mt-2 text-sm text-muted">
      <summary
        aria-controls={id}
        className="inline-flex min-h-[2.5rem] min-w-[2.5rem] cursor-pointer items-center rounded-md px-2 font-medium text-accent transition-colors duration-150 hover:bg-surface-2"
      >
        View as table
      </summary>
      <div id={id} className="mt-1 max-h-72 overflow-auto rounded-md border border-line">
        <table className="w-full border-collapse text-left text-sm tabular-nums">
          <caption className="sr-only">{text.summary}</caption>
          <thead className="sticky top-0 bg-surface-2">
            <tr>
              {text.columns.map((c) => (
                <th key={c} scope="col" className="px-3 py-2 font-medium text-ink">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {text.rows.map((r, i) => (
              <tr key={i} className="border-t border-line">
                {r.map((cell, j) => (
                  j === 0 ? <th key={j} scope="row" className="px-3 py-2 font-normal text-ink">{cell}</th> : <td key={j} className="px-3 py-2">{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

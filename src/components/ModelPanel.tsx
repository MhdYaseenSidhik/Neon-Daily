import type { ManifestForecast } from '../data/types';
import { formatDate, formatNumber, formatRatioPct } from '../data/format';
import { Badge, Card } from './ui';

/** The model, its metric and the backtest errors, from manifest.json. */
export function ModelPanel({ m }: { m: ManifestForecast }) {
  const rows: [string, string][] = [
    ['Experiment', m.experimentId],
    ['Created', `${formatDate(m.experimentCreatedAt.slice(0, 10))} ${m.experimentCreatedAt.slice(11, 16)} UTC`],
    ['Best model', m.bestModel],
    [`${m.metric.name} (validation)`, formatNumber(m.metric.value, 3)],
    ['Series', `${m.seriesCount} materials, ${m.granularity} granularity`],
    ['Prediction length', `${m.predictionLength} days`],
    ['Forecast period', `${formatDate(m.forecastFrom)} to ${formatDate(m.forecastTo)}`],
  ];
  return (
    <Card title="Model and backtest errors" subtitle="Backtest = predictions for held-out 2025 days the model did not see.">
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className="flex flex-wrap justify-between gap-2 border-t border-line py-1">
            <dt className="text-muted">{k}</dt>
            <dd className="num break-all font-medium text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mb-2 mt-4 flex items-center gap-2 text-sm font-semibold text-ink">
        Backtest errors <Badge tone="info">Backtest</Badge>
      </h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ['Daily MAE', formatNumber(m.backtestError.mae, 2)],
          ['Daily WAPE', formatRatioPct(m.backtestError.wape)],
          ['WAPE, 90-day totals', formatRatioPct(m.backtestError.totalsWape['90'])],
          ['WAPE, 180-day totals', formatRatioPct(m.backtestError.totalsWape['180'])],
          ['WAPE, 365-day totals', formatRatioPct(m.backtestError.totalsWape['365'])],
        ].map(([k, v]) => (
          <div key={k} className="rounded-sm bg-surface-2 p-3">
            <p className="text-xs text-muted">{k}</p>
            <p className="num mt-1 text-lg font-semibold text-ink">{v}</p>
          </div>
        ))}
      </div>
      <h3 className="mb-1 mt-4 text-sm font-semibold text-ink">Verdict</h3>
      <p className="text-sm text-muted">
        Generalization verdict: <strong className="text-ink">{m.verdict}</strong>.
      </p>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted">
        {m.verdictReasons.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </Card>
  );
}

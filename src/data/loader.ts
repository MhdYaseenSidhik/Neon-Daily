import type { DatasetMap, DatasetName } from './types';

const cache = new Map<string, Promise<unknown>>();

/** The one place that knows where data lives. Move the source (e.g. Cloud Storage) by changing this URL. */
export function datasetUrl(name: DatasetName): string {
  const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;
  return `${base}data/${name}.json`;
}

export function loadDataset<N extends DatasetName>(name: N): Promise<DatasetMap[N]> {
  const hit = cache.get(name);
  if (hit) return hit as Promise<DatasetMap[N]>;
  const p = fetch(datasetUrl(name)).then(async (res) => {
    if (!res.ok) throw new Error(`${name}.json could not be loaded (HTTP ${res.status})`);
    return (await res.json()) as DatasetMap[N];
  });
  // a failed load must be retryable
  p.catch(() => cache.delete(name));
  cache.set(name, p);
  return p;
}

export function clearDatasetCache(): void {
  cache.clear();
}

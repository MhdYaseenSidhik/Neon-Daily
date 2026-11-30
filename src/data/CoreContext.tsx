import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { loadDataset } from './loader';
import { SCHEMA_VERSION, type Dims, type Kpis, type Manifest } from './types';

export interface Core {
  manifest: Manifest;
  dims: Dims;
  kpis: Kpis;
}

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; core: Core };

const Ctx = createContext<Core | null>(null);

export function useCore(): Core {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCore outside CoreProvider');
  return c;
}

export function CoreProvider({
  children,
  loading,
  failed,
}: {
  children: ReactNode;
  loading: ReactNode;
  failed: (message: string, retry: () => void) => ReactNode;
}) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    Promise.all([loadDataset('manifest'), loadDataset('dims'), loadDataset('kpis')]).then(
      ([manifest, dims, kpis]) => {
        if (!live) return;
        if (manifest.schemaVersion !== SCHEMA_VERSION) {
          setState({
            status: 'error',
            message: `manifest.json declares schemaVersion ${manifest.schemaVersion}, but SCHEMA.md and this dashboard expect schemaVersion ${SCHEMA_VERSION}. The data is not shown, to avoid guessing.`,
          });
          return;
        }
        setState({ status: 'ready', core: { manifest, dims, kpis } });
      },
      (e: unknown) => live && setState({ status: 'error', message: e instanceof Error ? e.message : String(e) }),
    );
    return () => {
      live = false;
    };
  }, [attempt]);
  if (state.status === 'loading') return <>{loading}</>;
  if (state.status === 'error') return <>{failed(state.message, () => setAttempt((a) => a + 1))}</>;
  return <Ctx.Provider value={state.core}>{children}</Ctx.Provider>;
}

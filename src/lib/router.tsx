import { createContext, useCallback, useContext, useEffect, useMemo, useState, type AnchorHTMLAttributes, type ReactNode } from 'react';
import { ALL_PLANTS_PARAM, DEFAULT_PLANT, EMPTY_FILTERS, filtersFromSearch, filtersToSearch, type Filters } from '../data/filters';

/** Tiny hash router: routes live in the hash so the static site works on any host (GitHub Pages included).
 *  Format: #/path?plant=..&group=.. ; the query string is the shared view (global filters + screen params). */
interface Loc {
  path: string;
  params: URLSearchParams;
}
const parse = (): Loc => {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [path, q = ''] = raw.split('?');
  return { path: path || '/', params: new URLSearchParams(q) };
};

interface RouterValue {
  loc: Loc;
  navigate: (path: string, params?: URLSearchParams | Record<string, string>) => void;
  setParams: (patch: Record<string, string | null>) => void;
}
const Ctx = createContext<RouterValue | null>(null);

export function RouterProvider({ children }: { children: ReactNode }) {
  const [loc, setLoc] = useState<Loc>(parse);
  useEffect(() => {
    const on = () => setLoc(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const navigate = useCallback<RouterValue['navigate']>((path, params) => {
    const p = params instanceof URLSearchParams ? params : new URLSearchParams(params ?? {});
    const q = p.toString();
    window.location.hash = `${path}${q ? `?${q}` : ''}`;
  }, []);
  const setParams = useCallback<RouterValue['setParams']>((patch) => {
    const cur = parse();
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === '') cur.params.delete(k);
      else cur.params.set(k, v);
    }
    const q = cur.params.toString();
    window.history.replaceState(null, '', `#${cur.path}${q ? `?${q}` : ''}`);
    setLoc(parse());
  }, []);
  const value = useMemo(() => ({ loc, navigate, setParams }), [loc, navigate, setParams]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useRouter(): RouterValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useRouter outside RouterProvider');
  return v;
}

/** Global filters, kept in the query string so a view can be shared. */
export function useFilters(): [Filters, (patch: Partial<Filters>) => void, () => void] {
  const { loc, setParams } = useRouter();
  const filters = useMemo(() => filtersFromSearch(loc.params.toString()), [loc.params]);
  const set = useCallback(
    (patch: Partial<Filters>) => {
      const next: Record<string, string | null> = { ...(patch as Record<string, string>) };
      if ('plant' in patch) next.plant = patch.plant === '' ? ALL_PLANTS_PARAM : patch.plant === DEFAULT_PLANT ? null : (patch.plant as string);
      setParams(next);
    },
    [setParams],
  );
  const clear = useCallback(() => setParams({ ...EMPTY_FILTERS }), [setParams]);
  return [filters, set, clear];
}

/** One screen parameter (e.g. horizon `h`) in the query string. */
export function useParam(key: string, fallback = ''): [string, (v: string) => void] {
  const { loc, setParams } = useRouter();
  const value = loc.params.get(key) ?? fallback;
  return [value, (v) => setParams({ [key]: v === fallback ? null : v })];
}

export function NavLink({ to, children, ...rest }: { to: string; children: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const { loc } = useRouter();
  const search = filtersToSearch(filtersFromSearch(loc.params.toString()));
  return (
    <a href={`#${to}${search}`} {...rest}>
      {children}
    </a>
  );
}

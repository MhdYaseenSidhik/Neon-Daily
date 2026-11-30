import { useState, type ReactNode } from 'react';
import { BarChart3, Boxes, CalendarDays, Gauge, LayoutDashboard, Menu, Moon, PackageCheck, Receipt, Sun, TrendingUp, X } from 'lucide-react';
import { useCore } from '../data/CoreContext';
import { formatDate } from '../data/format';
import { NavLink, useRouter } from '../lib/router';
import { ThemeContext } from './Chart';
import { useTheme } from '../lib/theme';

export const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/kpis', label: 'KPI scorecard', icon: Gauge },
  { to: '/inventory', label: 'Inventory health', icon: Boxes },
  { to: '/replenishment', label: 'Replenishment', icon: PackageCheck },
  { to: '/consumption', label: 'Daily consumption', icon: BarChart3 },
  { to: '/forecast', label: 'Demand forecast', icon: TrendingUp },
  { to: '/plan', label: 'Plan vs actual', icon: Receipt },
];

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const { loc } = useRouter();
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {NAV.map(({ to, label, icon: Icon }) => {
        const current = to === '/' ? loc.path === '/' : loc.path.startsWith(to);
        return (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            aria-current={current ? 'page' : undefined}
            className={`flex h-ctl-lg items-center gap-3 rounded-sm px-3 text-sm font-medium transition-colors ${current ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-ink'}`}
          >
            <Icon size={20} aria-hidden="true" />
            {label}
          </NavLink>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { manifest, dims } = useCore();
  const [theme, toggle] = useTheme();
  const [open, setOpen] = useState(false);
  const plant = dims.plants[0];
  return (
    <ThemeContext.Provider value={theme}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-accent focus:inline-flex focus:min-h-[2.5rem] focus:items-center focus:px-4 focus:text-sm focus:font-medium focus:text-accent-contrast" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to main content</a>
      <div className="min-h-screen lg:flex">
        <aside className="hidden w-sidebar shrink-0 border-r border-line bg-surface p-4 lg:block">
          <div className="mb-6 px-3">
            <p className="text-base font-semibold text-ink">Inventory control</p>
            <p className="mt-1 text-xs text-muted">{plant ? `${plant.name}` : ''}</p>
          </div>
          <Nav />
        </aside>
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-line bg-surface px-4">
            <div className="flex items-center gap-2">
              <button type="button" className="btn lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
                {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
              </button>
              <p className="flex items-center gap-2 text-sm text-muted">
                <CalendarDays size={16} aria-hidden="true" />
                <span>
                  Data as of <strong className="font-semibold text-ink">{formatDate(manifest.asOf)}</strong>
                </span>
              </p>
            </div>
            <button type="button" className="btn" onClick={toggle} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
              {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
              <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </header>
          {open && (
            <div className="border-b border-line bg-surface p-3 lg:hidden">
              <Nav onNavigate={() => setOpen(false)} />
            </div>
          )}
          <main id="main" tabIndex={-1} className="mx-auto max-w-content px-4 py-6 outline-none sm:px-6 lg:px-8">{children}</main>
          <footer className="mx-auto max-w-content px-4 pb-8 sm:px-6 lg:px-8">
            <p role="note" className="rounded-sm bg-warning-soft px-3 py-2 text-xs text-warning" data-testid="disclaimer">
              {manifest.disclaimer} <span className="text-muted">Data as of {formatDate(manifest.asOf)}; generated {manifest.generatedAt.slice(0, 10)}.</span>
            </p>
          </footer>
        </div>
      </div>
    </ThemeContext.Provider>
  );
}

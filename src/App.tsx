import { lazy, Suspense } from 'react';
import { CoreProvider } from './data/CoreContext';
import { AppShell } from './components/AppShell';
import { FilterBar } from './components/FilterBar';
import { ErrorState, LoadingBlock } from './components/ui';
import { RouterProvider, useRouter } from './lib/router';

const Overview = lazy(() => import('./pages/Overview'));
const Scorecard = lazy(() => import('./pages/Scorecard'));
const Inventory = lazy(() => import('./pages/Inventory'));
const Replenishment = lazy(() => import('./pages/Replenishment'));
const Consumption = lazy(() => import('./pages/Consumption'));
const Forecast = lazy(() => import('./pages/Forecast'));
const PlanVsActual = lazy(() => import('./pages/PlanVsActual'));

function Routes() {
  const { loc } = useRouter();
  const p = loc.path;
  if (p === '/') return <Overview />;
  if (p === '/kpis') return <Scorecard />;
  if (p.startsWith('/inventory/')) return <Inventory materialId={decodeURIComponent(p.slice('/inventory/'.length))} />;
  if (p === '/inventory') return <Inventory />;
  if (p === '/replenishment') return <Replenishment />;
  if (p === '/consumption') return <Consumption />;
  if (p === '/forecast') return <Forecast />;
  if (p === '/plan') return <PlanVsActual />;
  return <ErrorState title="Page not found" message={`There is no screen at ${p}. Use the navigation to pick one.`} />;
}

export default function App() {
  return (
    <RouterProvider>
      <CoreProvider
        loading={<div className="mx-auto max-w-content p-8"><LoadingBlock label="Loading manifest, dimensions and KPIs" /></div>}
        failed={(message, retry) => <div className="mx-auto max-w-content p-8"><ErrorState title="The dashboard data cannot be used" message={message} onRetry={retry} /></div>}
      >
        <AppShell>
          <FilterBar />
          <Suspense fallback={<LoadingBlock />}>
            <Routes />
          </Suspense>
        </AppShell>
      </CoreProvider>
    </RouterProvider>
  );
}

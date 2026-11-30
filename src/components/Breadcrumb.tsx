import { ChevronRight } from 'lucide-react';

export interface Crumb {
  text: string;
  onClick?: () => void;
  current?: boolean;
}

export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-muted">
        {items.map((c, i) => (
          <li key={`${c.text}-${i}`} className="flex items-center gap-1">
            {i > 0 && <ChevronRight size={16} aria-hidden="true" />}
            {c.onClick && !c.current ? (
              <button type="button" className="min-h-[2.5rem] font-medium text-accent hover:underline" onClick={c.onClick}>
                {c.text}
              </button>
            ) : (
              <span aria-current={c.current ? 'page' : undefined} className={c.current ? 'font-semibold text-ink' : ''}>
                {c.text}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

# Design — Plant 1 inventory dashboard

No design or brand file existed in the repository, and the brief carries no Figma reference. Direction chosen: **"Stripe-dense calm"** — an enterprise, data-dense screen with neutral surfaces, one indigo accent, and semantic colours only where they carry meaning (KPI direction, status, alerts).

All values live in `src/styles/tokens.css` and are mapped into `tailwind.config.js`. Components use token classes (`bg-surface`, `text-muted`, `rounded-md`, `h-ctl-md`); a literal colour or pixel value in a component is a defect. Charts read the same variables at runtime (`src/lib/theme.ts`).

## Type
One family: Inter if present, else the system-ui stack. Scale 12 / 14 / 16 / 20 / 24 / 32 (`--text-xs … --text-2xl`). Body is 14. Figures use `font-variant-numeric: tabular-nums` (`.num`). Headings differ from body by size, weight (600) and colour; captions are muted.

## Spacing and layout
4px base scale: 4 / 8 / 12 / 16 / 24 / 32 / 48. Content is centred at a 1280px maximum with 16–32px page padding. Sidebar 240px on desktop; at 390px it becomes a top bar with a menu button.

## Colour
- Neutral surface scale: `bg`, `surface`, `surface-2`, `surface-3`. Borders are 12 % alpha slate.
- One accent (indigo): primary buttons, selected chips, links, focus ring.
- Semantic: success, warning, danger, info with soft backgrounds. A KPI change is green or red only when the catalog direction says so; `neutral` stays grey.
- Series palette (six categorical colours) re-tuned per theme. `--series-actual` is the neutral near-black / near-white used for actuals. `--band` is the forecast interval fill, `--shutdown` and `--shutdown-line` mark planned shutdown days, and the backtest is always drawn dashed with the "Backtest" label.
- Dark theme is designed, not inverted: lighter surfaces for depth, softer accent and semantic tones, shadows replaced by 1px rings.
- `[data-theme="light" | "dark"]` on `<html>`; with none set it follows the system. The toggle stores the choice.

## Radii, elevation, motion
Two radii (`--radius-sm` 6px for controls, `--radius-md` 10px for cards). Three elevations (`--shadow-1/2/3`). One motion duration (180ms) with a single ease-out curve; `prefers-reduced-motion` sets it to 0.

## Controls
Heights 32 / 36 / 40 (`h-ctl-sm|md|lg`); touch targets on the phone layout are 40px. Every control has hover, focus (2px accent ring, 2px offset), active and disabled states. Icons: lucide at 16px (inline) and 20px (navigation).

## Component inventory
AppShell (sidebar / top bar, theme toggle, global filters), FilterBar, PageHeader, DisclaimerBar (disclaimer + as-of), KpiTile, Delta (direction-coloured change), Sparkline, Card, Chip group (unit and horizon selectors), DataTable (sticky header, aligned numerics, virtualised for long lists), Chart (ECharts wrapper reading tokens), Skeleton, EmptyState, ErrorState, Badge (priority, status, criticality), Breadcrumb, Tooltip text for full INR values.

## States
Loading: skeletons in the final layout. Empty: says what belongs there and offers Clear filters. Error: inline, names the file or version mismatch, with Retry.

# Dashboard plan — Plant 1 (HZL_DEMO_01)

Source: `public/data/` only. Quantity is the primary measure, INR secondary (plan vs actual is value-based). Quantities in EA, SET and L are **never added together**: every quantity aggregate is shown per unit (one chip / series per unit) or per material group.
Every screen shows `manifest.disclaimer` (simulated POC) and the as-of date `manifest.asOf` (2025-12-31) in the footer strip.

**Global filters** (URL query string: `plant`, `type`, `group`, `crit`, `from`, `to`): plant (All plants / HZL_DEMO_01), material type (dims.materialTypes), material group (dims.materialGroups), criticality (dims.criticality), month range (from/to, YYYY-MM). Each screen declares which it honours. With one real plant, "All plants" equals HZL_DEMO_01 for the real-plant files; for kpis.json it selects the ALL_PLANTS portfolio rows (never summed).
KPI tiles and the scorecard are per plant only: when type / group / crit is set they keep the plant values and print "KPIs are per plant and are not filtered by material type, group or criticality".

Loading: manifest, dims, kpis load at start. Large files (consumption_daily 11.5 MB, forecast 4.5 MB, forecast_holdout 4.5 MB) load when their screen opens, with a skeleton in the final layout. Error: inline message with a Retry button. A schemaVersion other than 4 shows a blocking error naming both versions.

## 1. Overview (`/`)
Purpose: state of Plant 1 inventory this month and what needs attention.
- Tiles from kpis.json for the latest month (plant or ALL_PLANTS): Gross inventory value (`GROSS_INVENTORY_VALUE_INR`, INR), Gross inventory quantity (`GROSS_INVENTORY_QTY`, QTY — primary measure), Days on hand, Inventory turnover, Critical spare availability, Stockout lines, Non-moving value, Slow-moving value, Obsolete value. Each: label, value (INR lakh/crore, full value in tooltip), unit, change vs prior month (colour by `catalog.direction`; neutral never green/red), sparkline of the last 12 months, definition in a tooltip/info row, as-of date.
- Inventory status by count (materials.json, count by `inventoryStatus`) with UNDERSTOCK and CRITICAL_SHORTAGE counts = "understock" counts.
- Top alerts: (a) materials.json rows with `inventoryStatus` CRITICAL_SHORTAGE or UNDERSTOCK, VITAL and ESSENTIAL first; (b) reorder.json priority HIGH, sorted by `recommendedPrDate` then `estimatedValueInr` desc. Limit 8, link to the material detail.
- Available quantity by unit (materials.json sum `availableQty` per `uom`; three figures, not one).

## 2. KPI scorecard (`/kpis`)
Purpose: every KPI of the catalog (25).
- Table: KPI label, unit, latest value, prior month, change vs prior month (abs and %), same month last year, change vs last year, 12-month sparkline, direction badge. Value formatted by `catalog.uom`: INR Indian lakh/crore, PCT one decimal, DAYS one decimal, RATIO two decimals, COUNT / QTY integer.
- Scope switch: Plant 1 / All plants (ALL_PLANTS rows as published). Month picker bounded to the month range (default latest 2025-12).
- Colour by direction: lower_is_better falling = good; higher_is_better rising = good; neutral = muted.
- Click a row: a monthly trend chart (line, all 48 months) with the same KPI for both scopes.
- Empty state if a KPI has no rows for the month.

## 3. Inventory health and drill-down (`/inventory`)
Purpose: composition of stock.
- Source inventory_summary.json (filters: type, group, crit). Breakdowns: material type, movement class, inventory status, criticality, ABC class. Each is a bar chart of **material count** and a table with count, available quantity **per unit** (one column each EA / SET / L) and value INR (secondary).
- Drill-down: plant → material group (rows: materials, available qty with its group's unit, value INR, days on hand range from materials.json) → material list (materials.json rows of the group: id, description, type, criticality, ABC/XYZ, status, available qty + uom, safety / reorder / max stock, days on hand, T12M demand qty, value INR; sortable, virtualised) → material detail. Breadcrumb "Plant → group → material".
- Material detail (`/inventory/material/:id` or side panel): stock and classification (materials.json), reorder recommendation (reorder.json, reason text), consumption history (last 365 days, consumption_daily.json), backtest series 2025 (forecast_holdout.json series, labelled **Backtest**) and 2026 forecast with band (forecast.json rows), 3/6/12-month totals for the material (forecast.json totals).
- Empty state: "No materials match the current filters" with a Clear filters button.

## 4. Replenishment (`/replenishment`)
Source reorder.json (filters: type, group, crit, priority, shutdown-linked).
- Totals strip: count per priority, recommended quantity **per unit**, estimated value INR.
- Table: priority, material id, group, criticality, recommended PR date, recommended qty + uom, available / open PR / open PO qty, safety and reorder point, estimated value INR, shutdown id (flag "shutdown-linked" when `shutdownId` is set), reason (expandable). Sort on any column, default priority HIGH → LOW then PR date.

## 5. Daily consumption (`/consumption`)
Source consumption_daily.json (2022-01-01..2025-12-31, daily net consumption = 261 − 262).
- Controls: scope (unit EA / SET / L chips; default EA — one unit at a time for the plant series), material group, material, date-range brush (default last 12 months).
- Main chart: daily net consumption (line), 7-day and 30-day moving averages (toggle), planned shutdown periods shaded. Shutdown periods in history are **not in the data** (only 2026 `plannedShutdownDays`, see GAPS); for history the chart shades nothing and says so.
- Monthly totals bar chart (sum of days per month per unit / selected material).
- Summary tiles: total in range (per unit), average per day, peak day, days covered.
- Empty state when the group / material has no rows in the range.

## 6. Demand forecast (`/forecast`) — Module B, daily
Source forecast.json (and manifest.forecast, forecast_holdout.json for the backtest tab).
- Horizon selector 3 / 6 / 12 months from `horizons` (90 / 180 / 365 days), URL `h`.
- Horizon totals: forecast.json.totals (row per material and horizon, days = selected) summed per unit for the plant (cross-checked against `plantTotals`), per material group (sum of the totals rows of the group) and per material type; table per material with uom. Never recomputed from days, never summed across units.
- Daily chart: last 90 days of actuals (consumption_daily) then forecast days to the selected horizon; plant view uses byPlantDay for one unit at a time (unit chips), material view uses rows with the lower–upper band. Planned shutdown days (plannedShutdownDays: 23 days, SD0049, SD0050) shaded, with a note that the model was not given them. A vertical marker at the forecast start, labelled with from / to dates, horizon in days and months.
- Monthly totals: byPlantMonth per unit for the months in the horizon; a partial month shows "n of m days".
- Model panel (manifest.forecast): experiment id and creation time, model (WeightedEnsemble), metric RMSE 67.527, backtest MAE 57.36 and WAPE 16.0 %, totals WAPE 2.3 % / 5.5 % / 7.6 % for 90 / 180 / 365 days, verdict text and reasons.
- Backtest tab (forecast_holdout.json, always labelled "Backtest — held-out 2025, not a forecast"): actual vs predicted byPlantDay and byPlantMonth per unit, per material series with its band, the leaderboard, and the shutdown-day comparison (actual average 38.45 vs predicted 276.60 per material-day).
- Empty/error: if `available` is false, show `reason` and the backtest only.

## 7. Plan vs actual (`/plan`)
Source plan_vs_actual.json (value-based, INR; filters: group, type, month range, shutdown-driven).
- Banner "Value-based (INR). Plan, PO and GR are values, not quantities."
- Monthly chart: plan, PO and GR value, with variance; table by month, by group and by plant: plan, PO, GR, variance INR and %.
- Variance % shown from the rows (`variancePct`); totals recomputed as (PO − plan) / plan from summed values, not by averaging percentages.

## GAPS
1. **Potential inventory reduction and working-capital opportunity**: not among the 25 KPI codes, so no tile. They are not computed from other files.
2. **Understock and stockout counts over time**: only `STOCKOUT_LINES` (0 in the latest month) exists as a KPI series. Understock count is a current snapshot from materials.json (6 understock, 1 critical shortage), without history.
3. **Excess value**: no KPI code; excess is not shown.
4. **Historical shutdown periods**: forecast.json lists only 2026 shutdown days, so historical charts (consumption, backtest) cannot shade past shutdowns; `SHUTDOWN_CONSUMPTION_VALUE_INR` is 0 in the latest month. Only the 2026 forecast chart shades shutdowns.
5. **Forecast not given shutdown dates**: Context Flow does not pass future covariates; the backtest over-predicts on shutdown days (38.45 actual vs 276.60 predicted per material-day).
6. **Forecast experiment verdict**: `manifest.forecast.verdict` is "not read back"; the generalization block was not retrieved.
7. **Forecast band is per material only**: no band for plant totals (quantiles cannot be summed).
8. **Single plant**: dims has one plant, so plant-to-plant comparison and the plant level of the drill-down hold one entry. ALL_PLANTS exists only in kpis.json.
9. **Material group, type and criticality do not filter KPIs**: kpis.json is per plant only.
10. **No quantity in plan_vs_actual**: no plan quantity; only values.
11. **Single movement class (ACTIVE)** and non-moving, slow-moving, obsolete values of 0 in the latest month: the movement-class view carries no variation.
12. **Mixed units**: no single plant-wide quantity total exists; totals appear per unit (EA, SET, L).

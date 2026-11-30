# Data profile — public/data/ (schemaVersion 4, asOf 2025-12-31)

Profiled with `scripts/profile.mjs` and ad-hoc scripts on the branch built from PR #2 (which carries PR #1's files).

| File | Rows | Notes |
|---|---|---|
| manifest.json | 9 files listed | schemaVersion 4 = SCHEMA.md v4. generatedAt 2026-11-30T14:27:01Z. backcastIncluded false. plantScope HZL_DEMO_01. |
| dims.json | 22 | 1 plant, 12 material groups (each with `uom`), 2 material types (ZSPN, ZSPR), 3 criticality (DESIRABLE 90 %, ESSENTIAL 95 %, VITAL 99 %), movement class ACTIVE only, statuses CRITICAL_SHORTAGE / NORMAL / UNDERSTOCK. |
| kpis.json | 2,092 | 25 catalog KPIs; plants HZL_DEMO_01 and ALL_PLANTS (1,046 each); 48 months 2022-01..2025-12; scenario SIMULATED_BASELINE. UOM: INR, QTY, PCT, DAYS, COUNT, RATIO. |
| inventory_summary.json | 46 | by group x type x criticality x movement x status x ABC; has `uom`, `materials`, `availableQty`, `valueInr`. |
| materials.json | 50 | 29 ZSPR, 21 ZSPN; NORMAL 43, UNDERSTOCK 6, CRITICAL_SHORTAGE 1; VITAL 6, ESSENTIAL 18, DESIRABLE 26; ABC A22 B13 C15. |
| reorder.json | 18 | HIGH 6, MEDIUM 4, LOW 8; 4 shutdown-linked; recommended PR dates from 2025-12-31. |
| plan_vs_actual.json | 687 | 24 months 2024-01..2025-12; basis "value (INR)"; 111 shutdown-driven rows. |
| consumption_daily.json | 73,050 | 2022-01-01..2025-12-31 (1,461 days) x 50 materials, no gaps; no nulls, no negatives, min 23 max 400, no zero days. Row total EA 21,729,652, SET 948,007, L 946,676 (never added). Top-level `uom` null. |
| forecast.json | rows 18,250; totals 150; byPlantDay 1,095; byPlantMonth 36 | available true; daily; predictionLength 365; 2026-01-01..2026-12-31; horizons 90/180/365; 23 planned shutdown days (SD0049 2026-03-20..04-03, SD0050 2026-09-16..09-23); band lower/upper on rows only; 0 rows with predicted outside the band. |
| forecast_holdout.json | series 18,250; byPlantDay 1,095; byPlantMonth 36 | kind backtest; holdout 2025-01-01..2025-12-31; metric RMSE 67.527; MAE 57.36; WAPE 0.1603; totals WAPE 90/180/365 = 0.0230 / 0.0554 / 0.0764; shutdown days actual avg 38.45 vs predicted 276.60; leaderboard WeightedEnsemble 67.527, DirectTabular 79.722, SeasonalNaive 79.973. |

## Checks against the contract
- manifest.files row counts equal the array lengths in every file.
- Plant totals per unit (`plantTotals`) equal the sum of `totals` rows, `byPlantDay` and `rows` (differences < 0.05 from rounding):
  EA 1,402,043 / 2,871,605 / 5,854,907; SET 60,967 / 124,878 / 254,615; L 61,104 / 125,146 / 255,146 for 90 / 180 / 365 days.
- Several `uom` values exist (EA, SET, L), so every aggregate in the dashboard is per unit or per material group.
- KPI values in the latest month (2025-12): HZL_DEMO_01 gross inventory value 4,767,976,378.26 INR, days on hand 43.62, turnover 7.46; ALL_PLANTS 10,133,824,892.26 INR, days on hand 46.13, turnover 7.72.
- Non-moving / slow-moving / obsolete value and shares are 0 in the latest month, and stockout lines 0, while materials.json has 1 CRITICAL_SHORTAGE and 6 UNDERSTOCK.

## Deviations / caveats
- manifest.forecast.verdict is "not read back" (generalization verdict not retrieved).
- Context Flow did not give the model future shutdown dates; the backtest shows the model over-predicts on shutdown days.

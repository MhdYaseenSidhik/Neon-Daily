// Small fixture mirroring the SCHEMA.md v4 shapes, used by the render tests.
const mat = (id: string, o: Record<string, unknown> = {}) => ({
  materialId: id, plantId: 'HZL_DEMO_01', description: `Desc ${id}`, materialGroup: 'FILTERS', materialType: 'ZSPR', uom: 'EA', criticality: 'VITAL', abcClass: 'A', xyzClass: 'X',
  movementClass: 'ACTIVE', inventoryStatus: 'UNDERSTOCK', availableQty: 120, valueInr: 250000, daysOnHand: 12.5, daysSinceLastConsumption: 2, safetyStockQty: 50, reorderPointQty: 80, maxStockQty: 300, trailing12mDemandQty: 900, ...o,
});
const kpi = (code: string, month: string, plantId: string, value: number) => ({ month, plantId, kpiCode: code, value, scenario: 'SIM' });
const codes = [['GROSS_INVENTORY_QTY', 'QTY', 'neutral'], ['GROSS_INVENTORY_VALUE_INR', 'INR', 'lower_is_better'], ['DAYS_ON_HAND', 'DAYS', 'lower_is_better'], ['INVENTORY_TURNOVER', 'RATIO', 'higher_is_better'], ['CRITICAL_SPARE_AVAILABILITY_PCT', 'PCT', 'higher_is_better'], ['STOCKOUT_LINES', 'COUNT', 'lower_is_better'], ['NON_MOVING_VALUE_INR', 'INR', 'lower_is_better'], ['SLOW_MOVING_VALUE_INR', 'INR', 'lower_is_better'], ['OBSOLETE_VALUE_INR', 'INR', 'lower_is_better']];

const days = (from: string, n: number) => Array.from({ length: n }, (_, i) => new Date(Date.parse(`${from}T00:00:00Z`) + i * 86400000).toISOString().slice(0, 10));

export const FIXTURES: Record<string, unknown> = {
  manifest: {
    schemaVersion: 4, generatedAt: '2026-11-30T14:27:01Z', asOf: '2025-12-31', disclaimer: 'Simulated POC figure. Not actual performance.', backcastIncluded: false,
    files: [], forecast: {
      experimentId: 'exp1', experimentCreatedAt: '2026-11-30T14:23:56.666Z', problemType: 'time_series', granularity: 'day', predictionLength: 365, seriesCount: 2, bestModel: 'WeightedEnsemble',
      metric: { name: 'RMSE', value: 67.527 }, backtestError: { mae: 57.36, wape: 0.1603, totalsWape: { '90': 0.023, '180': 0.0554, '365': 0.0764 } }, verdict: 'not read back', verdictReasons: [],
      forecastAssetId: 'a', forecastFrom: '2026-01-01', forecastTo: '2026-12-31',
    },
  },
  dims: {
    plants: [{ plantId: 'HZL_DEMO_01', name: 'Demo Plant 01', type: 'Mine', region: 'IN' }],
    materialGroups: [{ code: 'FILTERS', name: 'Filters', uom: 'EA' }, { code: 'LUBRICANTS', name: 'Lubricants', uom: 'L' }],
    materialTypes: [{ code: 'ZSPR', name: 'Spares' }, { code: 'ZSPN', name: 'Non-stock spares' }],
    criticality: [{ code: 'VITAL', name: 'Vital' }, { code: 'ESSENTIAL', name: 'Essential' }],
    movementClasses: ['ACTIVE'], inventoryStatuses: ['NORMAL', 'UNDERSTOCK'],
  },
  kpis: {
    catalog: codes.map(([code, uom, direction]) => ({ code, label: code.replace(/_/g, ' ').toLowerCase(), uom, direction, definition: `Definition of ${code}.` })),
    rows: codes.flatMap(([code]) => ['2024-12', '2025-11', '2025-12'].flatMap((m, i) => [kpi(code, m, 'HZL_DEMO_01', 100 + i * 10), kpi(code, m, 'ALL_PLANTS', 900 + i * 10)])),
  },
  inventory_summary: { asOf: '2025-12-31', rows: [
    { plantId: 'HZL_DEMO_01', materialGroup: 'FILTERS', materialType: 'ZSPR', uom: 'EA', criticality: 'VITAL', movementClass: 'ACTIVE', inventoryStatus: 'UNDERSTOCK', abcClass: 'A', materials: 2, availableQty: 240, valueInr: 500000 },
    { plantId: 'HZL_DEMO_01', materialGroup: 'LUBRICANTS', materialType: 'ZSPN', uom: 'L', criticality: 'ESSENTIAL', movementClass: 'ACTIVE', inventoryStatus: 'NORMAL', abcClass: 'B', materials: 1, availableQty: 70, valueInr: 90000 },
  ] },
  materials: { asOf: '2025-12-31', rows: [mat('M1'), mat('M2', { inventoryStatus: 'NORMAL', criticality: 'ESSENTIAL' }), mat('M3', { materialGroup: 'LUBRICANTS', uom: 'L', materialType: 'ZSPN', inventoryStatus: 'CRITICAL_SHORTAGE' })] },
  reorder: { asOf: '2025-12-31', rows: [
    { recommendationId: 'R1', materialId: 'M1', plantId: 'HZL_DEMO_01', materialGroup: 'FILTERS', materialType: 'ZSPR', uom: 'EA', criticality: 'VITAL', priority: 'HIGH', recommendedPrDate: '2025-12-31', recommendedQty: 500, estimatedValueInr: 12500000, availableQty: 0, openPrQty: 0, openPoQty: 0, safetyStockQty: 10, reorderPointQty: 20, reason: 'Below safety stock.', shutdownId: 'SD0049' },
    { recommendationId: 'R2', materialId: 'M3', plantId: 'HZL_DEMO_01', materialGroup: 'LUBRICANTS', materialType: 'ZSPN', uom: 'L', criticality: 'ESSENTIAL', priority: 'LOW', recommendedPrDate: '2026-01-10', recommendedQty: 40, estimatedValueInr: 4000, availableQty: 5, openPrQty: 0, openPoQty: 0, safetyStockQty: 10, reorderPointQty: 20, reason: 'Routine.', shutdownId: null },
  ] },
  plan_vs_actual: { basis: 'value (INR)', rows: [
    { month: '2025-11', plantId: 'HZL_DEMO_01', materialGroup: 'FILTERS', materialType: 'ZSPR', shutdownDriven: false, planValueInr: 1000000, actualPoValueInr: 900000, actualGrValueInr: 800000, varianceInr: 100000, variancePct: 10 },
    { month: '2025-12', plantId: 'HZL_DEMO_01', materialGroup: 'LUBRICANTS', materialType: 'ZSPN', shutdownDriven: true, planValueInr: 500000, actualPoValueInr: 600000, actualGrValueInr: 400000, varianceInr: -100000, variancePct: -20 },
  ] },
  consumption_daily: { from: '2025-10-01', to: '2025-12-31', uom: null, rows: days('2025-10-01', 92).flatMap((d, i) => [
    { date: d, plantId: 'HZL_DEMO_01', materialId: 'M1', materialGroup: 'FILTERS', materialType: 'ZSPR', uom: 'EA', netConsumption: 100 + (i % 7) },
    { date: d, plantId: 'HZL_DEMO_01', materialId: 'M3', materialGroup: 'LUBRICANTS', materialType: 'ZSPN', uom: 'L', netConsumption: 10 },
  ]) },
  forecast: {
    available: true, reason: null, kind: 'forecast', granularity: 'day', predictionLength: 365, forecastFrom: '2026-01-01', forecastTo: '2026-12-31',
    horizons: [{ label: '3 months', days: 90 }, { label: '6 months', days: 180 }, { label: '12 months', days: 365 }],
    plannedShutdownDays: [{ plantId: 'HZL_DEMO_01', date: '2026-03-20', shutdownId: 'SD0049' }, { plantId: 'HZL_DEMO_01', date: '2026-03-21', shutdownId: 'SD0049' }],
    totals: [90, 180, 365].flatMap((n) => [
      { seriesId: 'M1|HZL_DEMO_01', materialId: 'M1', plantId: 'HZL_DEMO_01', materialGroup: 'FILTERS', materialType: 'ZSPR', uom: 'EA', days: n, predicted: n * 100 },
      { seriesId: 'M3|HZL_DEMO_01', materialId: 'M3', plantId: 'HZL_DEMO_01', materialGroup: 'LUBRICANTS', materialType: 'ZSPN', uom: 'L', days: n, predicted: n * 10 },
    ]),
    byPlantDay: days('2026-01-01', 365).flatMap((d, i) => [{ plantId: 'HZL_DEMO_01', uom: 'EA', date: d, dayAhead: i + 1, predicted: 100 }, { plantId: 'HZL_DEMO_01', uom: 'L', date: d, dayAhead: i + 1, predicted: 10 }]),
    byPlantMonth: ['2026-01', '2026-02', '2026-03', '2026-04'].map((m, i) => ({ plantId: 'HZL_DEMO_01', uom: 'EA', month: m, predicted: 3000, days: [31, 28, 31, 30][i] })),
    rows: days('2026-01-01', 365).map((d, i) => ({ seriesId: 'M1|HZL_DEMO_01', materialId: 'M1', plantId: 'HZL_DEMO_01', materialGroup: 'FILTERS', materialType: 'ZSPR', uom: 'EA', date: d, dayAhead: i + 1, predicted: 100, lower: 80, upper: 120 })),
  },
  forecast_holdout: {
    kind: 'backtest', granularity: 'day', note: 'Backtest on held-out 2025 days.', experimentId: 'exp1', predictionLength: 365, holdoutFrom: '2025-01-01', holdoutTo: '2025-12-31', metric: { name: 'RMSE', value: 67.527 },
    error: { mae: 57.36, wape: 0.1603, totals: [{ days: 90, wape: 0.023 }, { days: 180, wape: 0.0554 }, { days: 365, wape: 0.0764 }], shutdownDays: { actualAvg: 38.45, predictedAvg: 276.6 } },
    leaderboard: [{ model: 'WeightedEnsemble', metric: 67.527 }],
    byPlantDay: days('2025-01-01', 30).map((d) => ({ plantId: 'HZL_DEMO_01', uom: 'EA', date: d, actual: 100, predicted: 95 })),
    byPlantMonth: [{ plantId: 'HZL_DEMO_01', uom: 'EA', month: '2025-01', actual: 3000, predicted: 2900 }],
    series: days('2025-01-01', 30).map((d) => ({ seriesId: 'M1|HZL_DEMO_01', materialId: 'M1', plantId: 'HZL_DEMO_01', materialGroup: 'FILTERS', materialType: 'ZSPR', uom: 'EA', date: d, actual: 100, predicted: 95, lower: 80, upper: 110 })),
  },
};

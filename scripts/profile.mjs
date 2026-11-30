import fs from 'node:fs';
const d = 'public/data/';
const L = (n) => JSON.parse(fs.readFileSync(d + n, 'utf8'));
const keys = (o) => Object.keys(o);
const out = {};
const man = L('manifest.json');
out.manifest = { ...man, files: man.files.map((f) => [f.name, f.rows]) };
out.manifestForecast = man.forecast;
for (const n of ['dims', 'kpis', 'inventory_summary', 'materials', 'reorder', 'plan_vs_actual', 'consumption_daily', 'forecast', 'forecast_holdout']) {
  const j = L(n + '.json');
  const o = { topKeys: keys(j) };
  for (const k of keys(j)) if (Array.isArray(j[k])) { o[k] = { n: j[k].length, sample: j[k][0] }; }
  out[n] = o;
}
const dims = L('dims.json');
out.dims = dims;
const k = L('kpis.json');
out.kpiCatalog = k.catalog;
out.kpiPlants = [...new Set(k.rows.map((r) => r.plantId))];
out.kpiMonths = [Math.min(...[0]), [...new Set(k.rows.map((r) => r.month))].sort().filter((_, i, a) => i === 0 || i === a.length - 1)];
out.kpiScenarios = [...new Set(k.rows.map((r) => r.scenario))];
out.kpiMonthCount = new Set(k.rows.map((r) => r.month)).size;
const c = L('consumption_daily.json');
out.consumption = { from: c.from, to: c.to, uom: c.uom, rows: c.rows.length, days: new Set(c.rows.map((r) => r.date)).size, materials: new Set(c.rows.map((r) => r.materialId)).size, nulls: c.rows.filter((r) => r.netConsumption == null).length, neg: c.rows.filter((r) => r.netConsumption < 0).length, sample: c.rows[0] };
const f = L('forecast.json');
out.forecast = { available: f.available, reason: f.reason, horizons: f.horizons, from: f.forecastFrom, to: f.forecastTo, note: f.note, pl: f.predictionLength, shutdowns: f.plannedShutdownDays.length, rows: f.rows.length, totals: f.totals.length, totalsSample: f.totals.slice(0, 3), byPlantDay: f.byPlantDay.length, byPlantDaySample: f.byPlantDay[0], byPlantMonth: f.byPlantMonth, plantTotals: f.plantTotals, keys: keys(f), rowSample: f.rows[0] };
const h = L('forecast_holdout.json');
out.holdout = { ...Object.fromEntries(keys(h).filter((x) => !Array.isArray(h[x])).map((x) => [x, h[x]])), series: h.series.length, byPlantDay: h.byPlantDay.length, byPlantMonth: h.byPlantMonth, seriesSample: h.series[0], byDaySample: h.byPlantDay[0] };
const pv = L('plan_vs_actual.json');
out.pva = { keys: keys(pv), basis: pv.basis, months: [...new Set(pv.rows.map((r) => r.month))].length, sample: pv.rows[0] };
const mat = L('materials.json');
out.matUom = [...new Set(mat.rows.map((r) => r.materialGroup + ':' + r.uom))];
const ro = L('reorder.json');
out.reorderPriorities = [...new Set(ro.rows.map((r) => r.priority))];
out.reorderSample = ro.rows[0];
out.materialsSample = mat.rows[0];
const inv = L('inventory_summary.json');
out.invSample = inv.rows[0];
console.log(JSON.stringify(out, null, 1));

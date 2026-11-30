// Empty-dataset (HTTP 200 with every array emptied), per-route titles, units and backtest labels. Run: node scripts/states3.mjs <port>
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire('/usr/local/lib/node_modules/')('playwright');
const port = process.argv[2];
const base = `http://127.0.0.1:${port}/#`;
const browser = await chromium.launch();
const out = [];
const ok = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const empty = (f) => {
  const j = JSON.parse(readFileSync(`public/data/${f}.json`, 'utf8'));
  for (const k of Object.keys(j)) if (Array.isArray(j[k])) j[k] = [];
  return JSON.stringify(j);
};
const settle = async (page) => {
  await page.waitForSelector('main h1', { timeout: 20000 });
  await page.waitForFunction(() => !document.querySelector('[role=status][aria-label^="Loading"]'), null, { timeout: 20000 });
  await page.waitForTimeout(900);
};

const screens = [
  ['Overview', '/', ['materials', 'reorder']],
  ['Material detail', '/inventory/HZL1000155', ['reorder', 'forecast', 'forecast_holdout', 'consumption_daily']],
  ['Daily consumption', '/consumption', ['consumption_daily']],
  ['Demand forecast', '/forecast', ['forecast']],
  ['Backtest', '/forecast?tab=backtest', ['forecast_holdout']],
  ['Plan vs actual', '/plan', ['plan_vs_actual']],
  ['Inventory health', '/inventory', ['inventory_summary', 'materials']],
  ['Replenishment', '/replenishment', ['reorder']],
];
for (const [name, path, files] of screens) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  for (const f of files) await page.route(`**/data/${f}.json`, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: empty(f) }));
  await page.goto(base + path);
  await settle(page);
  const t = await page.locator('main').innerText();
  ok(`${name}: empty data does not crash`, errs.length === 0, errs.slice(0, 1).join('|').slice(0, 120));
  ok(`${name}: empty data shows no NaN/undefined/Infinity`, !/\bNaN\b|undefined|Infinity/.test(t));
  const msg = (await page.locator('[role=alert], .empty, [data-empty]').count()) > 0 || /\b(no |not available|nothing|unavailable)/i.test(t);
  ok(`${name}: empty data says so in words`, msg);
  await ctx.close();
}

// per-route document titles
{
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const titles = new Set();
  for (const r of ['/', '/kpis', '/inventory', '/replenishment', '/consumption', '/forecast', '/plan']) {
    await page.goto(base + r);
    await settle(page);
    titles.add(await page.title());
  }
  ok('each route has its own document title', titles.size === 7, JSON.stringify([...titles]).slice(0, 200));
}

// units and labels on remaining screens
{
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  for (const [name, path] of [['Material detail', '/inventory/HZL1000155'], ['Backtest', '/forecast?tab=backtest'], ['Plan vs actual', '/plan'], ['Scorecard', '/kpis']]) {
    await page.goto(base + path);
    await settle(page);
    const t = await page.locator('main').innerText();
    ok(`${name}: no quantity summed across units`, !/\d[\d,.]*\s*(EA|SET|L)\s*[+&]\s*\d[\d,.]*\s*(EA|SET|L)\b/.test(t));
    if (name === 'Backtest') {
      ok('Backtest: says backtest, never presents it as the forecast', /backtest/i.test(t) && /held-out|holdout|actual/i.test(t));
      ok('Backtest: shows shutdown-day comparison', /shutdown/i.test(t));
    }
    if (name === 'Plan vs actual') ok('Plan vs actual: labelled value-based', /value-based|value based/i.test(t));
  }
}

// reduced motion while the skeleton is showing
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.route('**/data/consumption_daily.json', async (r) => { await new Promise((x) => setTimeout(x, 2500)); r.continue(); });
  await page.goto(base + '/consumption');
  await page.waitForSelector('[role=status][aria-label^="Loading"]', { timeout: 10000 });
  await page.waitForTimeout(300);
  const a = await page.evaluate(() => document.getAnimations().filter((x) => x.playState === 'running' && x.effect.getComputedTiming().duration > 1).length);
  ok('reduced motion: skeleton does not animate', a === 0, `running=${a}`);
}

// Space key toggles a chip too
{
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(base + '/forecast');
  await settle(page);
  const chip = page.getByRole('button', { name: '180 days', exact: false }).first();
  if (await chip.count()) {
    await chip.focus();
    await page.keyboard.press('Space');
    await page.waitForTimeout(400);
    ok('chip toggles with Space', (await chip.getAttribute('aria-pressed')) === 'true');
  } else ok('chip toggles with Space', false, 'no 180 chip found');
}
console.log(out.join('\n'));
const fails = out.filter((l) => l.startsWith('FAIL')).length;
console.log(fails ? `FAILS ${fails}` : `ALL PASS ${out.length}/${out.length}`);
await browser.close();

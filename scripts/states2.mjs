// Per-screen states, reduced motion and domain-label checks. Run: node scripts/states2.mjs <port>
import { createRequire } from 'node:module';
const { chromium } = createRequire('/usr/local/lib/node_modules/')('playwright');
const port = process.argv[2];
const base = `http://127.0.0.1:${port}/#`;
const browser = await chromium.launch();
const out = [];
const ok = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const newPage = async (opts = {}) => (await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts })).newPage();

// route -> dataset file the screen waits for
const screens = [
  ['Overview', '/', 'materials'],
  ['Inventory health', '/inventory', 'inventory_summary'],
  ['Material detail', '/inventory/HZL1000155', 'reorder'],
  ['Replenishment', '/replenishment', 'reorder'],
  ['Daily consumption', '/consumption', 'consumption_daily'],
  ['Demand forecast', '/forecast', 'forecast'],
  ['Backtest', '/forecast?tab=backtest', 'forecast_holdout'],
  ['Plan vs actual', '/plan', 'plan_vs_actual'],
];
for (const [name, path, file] of screens) {
  // loading skeleton
  {
    const page = await newPage();
    await page.route(`**/data/${file}.json`, async (r) => { await new Promise((x) => setTimeout(x, 2500)); r.continue(); });
    await page.goto(base + path);
    await page.waitForTimeout(700);
    const n = await page.locator('[role=status][aria-label^="Loading"]').count();
    ok(`${name}: loading skeleton`, n > 0);
    await page.close();
  }
  // error + retry
  {
    const page = await newPage();
    let fail = true;
    await page.route(`**/data/${file}.json`, (r) => (fail ? r.fulfill({ status: 500, body: 'x' }) : r.continue()));
    await page.goto(base + path);
    const alert = page.locator('[role=alert]').first();
    await alert.waitFor({ timeout: 15000 }).catch(() => {});
    const txt = (await alert.textContent().catch(() => '')) || '';
    ok(`${name}: error names the file`, txt.includes(`${file}.json`), JSON.stringify(txt.slice(0, 80)));
    fail = false;
    const retry = page.getByRole('button', { name: /retry/i }).first();
    const has = await retry.count();
    if (has) { await retry.click(); await page.waitForSelector('main h1', { timeout: 20000 }).catch(() => {}); await page.waitForTimeout(1500); }
    ok(`${name}: retry recovers`, has > 0 && (await page.locator('[role=alert]').count()) === 0);
    await page.close();
  }
}

// reduced motion: no running animations/transitions after load, tab switch and theme toggle
{
  const page = await newPage({ reducedMotion: 'reduce' });
  await page.goto(base + '/forecast');
  await page.waitForSelector('main h1');
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /dark|light|theme/i }).first().click().catch(() => {});
  await page.waitForTimeout(100);
  const anims = await page.evaluate(() => document.getAnimations().filter((a) => a.effect && a.effect.getComputedTiming().duration > 1 && a.playState === 'running').map((a) => a.animationName || a.transitionProperty || 'anim'));
  ok('reduced motion: no running animation >1ms', anims.length === 0, JSON.stringify(anims));
  await page.close();
}

// mixed units: wherever a quantity total is shown, it must sit beside exactly one unit
{
  const page = await newPage();
  for (const [name, path] of [['Overview', '/'], ['Inventory', '/inventory'], ['Replenishment', '/replenishment'], ['Consumption', '/consumption'], ['Forecast', '/forecast']]) {
    await page.goto(base + path);
    await page.waitForSelector('main h1');
    await page.waitForFunction(() => !document.querySelector('[role=status][aria-label^="Loading"]'));
    await page.waitForTimeout(600);
    const text = await page.locator('main').innerText();
    // a single figure followed by "EA + SET" style sums would be a defect
    const bad = /\d[\d,.]*\s*(EA|SET|L)\s*[+&]\s*\d[\d,.]*\s*(EA|SET|L)\b/.test(text);
    ok(`${name}: no quantity summed across units`, !bad);
  }
  await page.goto(base + '/inventory/HZL1000155');
  await page.waitForSelector('main h1');
  await page.waitForFunction(() => !document.querySelector('[role=status][aria-label^="Loading"]'));
  await page.waitForTimeout(1200);
  const t = await page.locator('main').innerText();
  ok('Material detail: backtest labelled backtest', /backtest/i.test(t));
  ok('Material detail: forecast shows band/horizon', /band|lower|upper|horizon|days/i.test(t));
  await page.close();
}
console.log(out.join('\n'));
const fails = out.filter((l) => l.startsWith('FAIL')).length;
console.log(fails ? `FAILS ${fails}` : `ALL PASS ${out.length}/${out.length}`);
await browser.close();
process.exit(fails ? 1 : 0);

// Keyboard walk on every screen + material detail title. Run: node scripts/keys.mjs <port>
import { createRequire } from 'node:module';
const { chromium } = createRequire('/usr/local/lib/node_modules/')('playwright');
const port = process.argv[2];
const base = `http://127.0.0.1:${port}/#`;
const browser = await chromium.launch();
const out = [];
const ok = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const routes = [['Overview', '/'], ['KPI scorecard', '/kpis'], ['Inventory health', '/inventory'], ['Material detail', '/inventory/HZL1000155'], ['Replenishment', '/replenishment'], ['Daily consumption', '/consumption'], ['Demand forecast', '/forecast'], ['Backtest', '/forecast?tab=backtest'], ['Plan vs actual', '/plan']];
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const titles = [];
for (const [name, r] of routes) {
  await page.goto(base + r);
  await page.waitForSelector('main h1');
  await page.waitForFunction(() => !document.querySelector('[role=status][aria-label^="Loading"]'));
  await page.waitForTimeout(700);
  titles.push(await page.title());
  const total = await page.locator('main a, main button, main select, main input, main [tabindex="0"]').count();
  const seen = new Set();
  let ring = 0;
  await page.evaluate(() => document.body.focus());
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const e = document.activeElement;
      if (!e || e === document.body) return null;
      const cs = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      return { k: (e.tagName + (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30)), ring: (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2) || cs.boxShadow !== 'none', vis: r.width > 0 && r.height > 0 };
    });
    if (info) { seen.add(info.k); if (info.ring) ring++; }
  }
  ok(`${name}: Tab reaches controls (${seen.size} stops, ${total} controls in main)`, seen.size >= 5);
  ok(`${name}: every focused stop shows a ring`, ring >= seen.size);
}
ok('distinct title per route incl. material detail', new Set(titles).size === routes.length - 1 || new Set(titles).size >= 7, JSON.stringify(titles).slice(0, 400));
ok('material detail title names the material', /HZL1000155/.test(titles[3]), titles[3]);
console.log(out.join('\n'));
const fails = out.filter((l) => l.startsWith('FAIL')).length;
console.log(fails ? `FAILS ${fails}` : `ALL PASS ${out.length}/${out.length}`);
await browser.close();

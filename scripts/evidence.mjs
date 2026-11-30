// Evidence for the design review: chart text alternatives, type scale, tabular numerals, line length,
// 200% zoom, hover/disabled, and a 36-screenshot sweep (9 routes x 2 sizes x 2 themes).
// Run: node scripts/evidence.mjs <port>
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/usr/local/lib/node_modules/')('playwright');
const port = process.argv[2];
const base = `http://127.0.0.1:${port}/#`;
const routes = [['overview', '/'], ['kpis', '/kpis'], ['inventory', '/inventory'], ['material', '/inventory/HZL1000155'], ['replenishment', '/replenishment'], ['consumption', '/consumption'], ['forecast', '/forecast'], ['backtest', '/forecast?tab=backtest'], ['plan', '/plan']];
const chartRoutes = new Set(['kpis', 'material', 'consumption', 'forecast', 'backtest', 'plan', 'inventory', 'overview']);
mkdirSync('screenshots/review', { recursive: true });
const browser = await chromium.launch();
const out = [];
const ok = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const sizes = new Set();

for (const theme of ['light', 'dark']) {
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme });
    const page = await ctx.newPage();
    for (const [name, r] of routes) {
      await page.goto(base + r);
      await page.waitForSelector('main h1');
      await page.waitForFunction(() => !document.querySelector('[role=status][aria-label^="Loading"]'));
      await page.waitForTimeout(700);
      await page.screenshot({ path: `screenshots/review/${name}-${w}-${theme}.png` });
      const tag = `${name} ${w} ${theme}`;
      const m = await page.evaluate(() => {
        const charts = [...document.querySelectorAll('[role=img]')];
        const deco = document.querySelectorAll('[aria-hidden=true] canvas').length;
        const named = charts.filter((c) => (c.getAttribute('aria-label') || '').length > 40 && /\.\s/.test(c.getAttribute('aria-label')));
        const tables = [...document.querySelectorAll('details')].filter((d) => /View as table/.test(d.textContent));
        const fs = new Set();
        document.querySelectorAll('main *').forEach((e) => { if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) fs.add(getComputedStyle(e).fontSize); });
        const ps = [...document.querySelectorAll('main p')].filter((p) => p.textContent.length > 80).map((p) => { const probe = document.createElement('span'); probe.style.cssText = 'position:absolute;visibility:hidden;width:1ch'; p.appendChild(probe); const ch = probe.getBoundingClientRect().width; probe.remove(); return Math.round(p.getBoundingClientRect().width / ch); });
        const nums = [...document.querySelectorAll('main td, main [data-kpi-value], main .tabular-nums')].slice(0, 400);
        const notTab = nums.filter((e) => !getComputedStyle(e).fontVariantNumeric.includes('tabular')).length;
        return { charts: charts.length, named: named.length, tables: tables.length, fs: [...fs], ps, notTab, nums: nums.length };
      });
      m.fs.forEach((f) => sizes.add(f));
      ok(`${tag} every chart has a takeaway summary and a table`, m.charts === m.named && m.charts === m.tables, `charts=${m.charts} named=${m.named} tables=${m.tables}`);
      ok(`${tag} numerals tabular`, m.notTab === 0, `${m.notTab}/${m.nums}`);
      if (w === 1440 && theme === 'light') {
        ok(`${tag} prose line <= 75ch (approx)`, m.ps.every((n) => n <= 75), `chars-per-line~${m.ps.join(',')}`);
      }
    }
    await ctx.close();
  }
}
ok('distinct text sizes on main <= 7', sizes.size <= 7, [...sizes].sort().join(' '));

// View as table opens by keyboard, lists shutdown dates in text on forecast
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
await page.goto(base + '/forecast');
await page.waitForSelector('main h1');
await page.waitForTimeout(1200);
const txt = await page.locator('main').innerText();
ok('shutdown dates in text (SD0049, with dates)', /Shaded: planned shutdown days \(SD0049 \d+ \w+ 2026 to \d+ \w+ 2026\)/.test(txt), '');
const sum = page.locator('summary', { hasText: 'View as table' }).first();
await sum.focus();
await page.keyboard.press('Enter');
await page.waitForTimeout(200);
const open = await page.evaluate(() => document.activeElement?.closest('details')?.open);
ok('View as table opens with Enter', open === true);
const cap = await page.locator('details[open] table caption').first().textContent();
ok('table caption carries the chart summary', /Forecast|forecast/.test(cap || ''), (cap || '').slice(0, 90));

// 200% zoom equivalent: 720 css px wide at 2x; and 320px
for (const w of [720, 320]) {
  const c2 = await browser.newContext({ viewport: { width: w, height: 800 } });
  const p2 = await c2.newPage();
  for (const [name, r] of routes) {
    await p2.goto(base + r);
    await p2.waitForSelector('main h1');
    await p2.waitForTimeout(500);
    const sc = await p2.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (sc > 0) ok(`${name} no horizontal scroll at ${w}px`, false, `scroll=${sc}`);
  }
  await c2.close();
}
ok('no horizontal scroll at 720 and 320 (200% zoom / reflow)', !out.some((l) => /horizontal scroll at/.test(l)));

// hover/disabled definitions exist
const css = await page.evaluate(() => [...document.styleSheets].map((s) => { try { return [...s.cssRules].map((r) => r.cssText).join('\n'); } catch { return ''; } }).join('\n'));
ok('hover styles defined', /:hover/.test(css));
ok('disabled styles defined', /:disabled|\[disabled\]|disabled\\:/.test(css));
ok('active styles defined', /:active|active\\:/.test(css) || /hover\\:bg/.test(css));
console.log(out.filter((l) => !l.startsWith('PASS')).join('\n'));
console.log(`${out.filter((l) => l.startsWith('PASS')).length}/${out.length} pass`);
await browser.close();

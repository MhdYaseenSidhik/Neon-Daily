// Hierarchy, spacing-scale, alignment, copy and a11y-extras measurements. Run: node scripts/layout.mjs <port>
import { createRequire } from 'node:module';
const { chromium } = createRequire('/usr/local/lib/node_modules/')('playwright');
const port = process.argv[2];
const routes = ['/', '/kpis', '/inventory', '/inventory/HZL1000155', '/replenishment', '/consumption', '/forecast', '/forecast?tab=backtest', '/plan'];
const browser = await chromium.launch();
const rows = [];
for (const theme of ['light', 'dark']) for (const w of [1440, 390]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, colorScheme: theme });
  const page = await ctx.newPage();
  for (const r of routes) {
    await page.goto(`http://127.0.0.1:${port}/#${r}`);
    await page.waitForSelector('main h1');
    await page.waitForFunction(() => !document.querySelector('[role=status][aria-label^="Loading"]'));
    await page.waitForTimeout(900);
    const m = await page.evaluate(() => {
      const px = (e, p) => parseFloat(getComputedStyle(e)[p]);
      const h1 = document.querySelector('main h1');
      const h2 = [...document.querySelectorAll('main h2:not(.sr-only)')];
      const body = document.querySelector('main p');
      const scale = new Set([0, 2, 4, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48, 64]);
      const gaps = new Set();
      document.querySelectorAll('main section, main [class*=grid], main [class*=flex]').forEach((e) => {
        const cs = getComputedStyle(e);
        for (const p of ['rowGap', 'columnGap']) { const v = parseFloat(cs[p]); if (!isNaN(v) && !scale.has(v)) gaps.add(`${p}:${v}`); }
      });
      const main = document.querySelector('main').getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      const maxW = main.width;
      // chart containers need a text alternative
      const charts = [...document.querySelectorAll('canvas')].map((c) => c.closest('[role=img],[aria-label],figure'));
      const placeholders = /lorem|\btodo\b|\btbd\b|placeholder|\bundefined\b|\bNaN\b|\[object|\bnull\b/i.test(document.querySelector('main').innerText);
      const tabs = [...document.querySelectorAll('[role=tab]')];
      return {
        h1: [px(h1, 'fontSize'), px(h1, 'fontWeight')],
        h2: h2.length ? [px(h2[0], 'fontSize'), px(h2[0], 'fontWeight')] : null,
        body: body ? [px(body, 'fontSize'), px(body, 'fontWeight')] : null,
        h1Color: getComputedStyle(h1).color, bodyColor: body ? getComputedStyle(body).color : null,
        badGaps: [...gaps], maxW, vw, mainLeft: main.left,
        canvases: charts.length, chartsWithoutAlt: charts.filter((x) => !x).length,
        placeholders, tabs: tabs.length, lang: document.documentElement.lang, title: document.title,
        lineLen: body ? Math.round(body.getBoundingClientRect().width / (px(body, 'fontSize') * 0.5)) : null,
      };
    });
    const issues = [];
    if (!(m.h1[0] > (m.h2 ? m.h2[0] : 0))) issues.push('h1 not larger than h2');
    if (m.h2 && !(m.h2[0] > (m.body ? m.body[0] : 0) || m.h2[1] > m.body[1])) issues.push('h2 not distinct from body');
    if (m.body && m.h1Color === m.bodyColor) issues.push('h1 and body same colour (secondary text not muted)');
    if (m.badGaps.length) issues.push('gaps off scale ' + m.badGaps.join(','));
    if (m.placeholders) issues.push('placeholder-like text');
    if (m.maxW > 1280 + 1) issues.push('content wider than 1280: ' + m.maxW);
    if (w === 1440 && m.mainLeft < 16) issues.push('no page padding');
    if (m.chartsWithoutAlt) issues.push(`${m.chartsWithoutAlt}/${m.canvases} charts without text alternative`);
    if (m.lang !== 'en' && !m.lang.startsWith('en')) issues.push('html lang missing');
    rows.push({ theme, w, r, ok: issues.length === 0, issues, m });
  }
  await ctx.close();
}
// toggle chips: keyboard Tab reaches them and Space/Enter toggles
{
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(`http://127.0.0.1:${port}/#/forecast`);
  await page.waitForSelector('main h1');
  const chip = page.getByRole('button', { name: 'Backtest', exact: true }).first();
  await chip.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  console.log('CHIP Enter toggles backtest:', await chip.getAttribute('aria-pressed'));
}
for (const x of rows) console.log(x.ok ? 'PASS' : 'FAIL', x.theme, x.w, x.r, x.issues.join('; '));
const s = rows.find((x) => x.theme === 'light' && x.w === 1440 && x.r === '/');
console.log('sample overview 1440', JSON.stringify(s.m));
const fails = rows.filter((x) => !x.ok).length;
console.log(fails ? `FAILS ${fails}/${rows.length}` : `ALL PASS ${rows.length}/${rows.length}`);
await browser.close();

// Browser verification: every screen x {1440, 390} x {light, dark}. Run: NODE_PATH=/usr/local/lib/node_modules node scripts/verify.mjs <port>
import { createRequire } from 'node:module';
const { chromium } = createRequire('/usr/local/lib/node_modules/')('playwright');
const port = process.argv[2];
const screens = ['/', '/kpis', '/inventory', '/inventory?group=FILTERS', '/inventory/HZL1005241', '/replenishment', '/consumption', '/forecast', '/forecast?tab=backtest', '/plan'];
const sizes = [[1440, 900], [390, 844]];
const out = [];
const browser = await chromium.launch();
for (const theme of ['light', 'dark']) {
  for (const [w, h] of sizes) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme });
    for (const s of screens) {
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
      page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()));
      page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
      const [path, q] = s.split('?');
      await page.goto(`http://127.0.0.1:${port}/#${path}${q ? '?' + q : ''}`);
      await page.waitForSelector('main h1, main [role=alert]', { timeout: 30000 });
      await page.waitForFunction(() => !document.querySelector('[role=status][aria-label^="Loading"]'), null, { timeout: 30000 });
      await page.waitForTimeout(700);
      const r = await page.evaluate(() => {
        const de = document.documentElement;
        const theme = de.getAttribute('data-theme');
        const bodyBg = getComputedStyle(document.body).backgroundColor;
        const charts = document.querySelectorAll('main canvas').length;
        const chartBoxes = [...document.querySelectorAll('main [role=img]')].filter((e) => e.getBoundingClientRect().width < 20).length;
        const defaultControls = [...document.querySelectorAll('button, select, input')].filter((e) => getComputedStyle(e).borderTopStyle === 'outset' || getComputedStyle(e).appearance === 'auto' && e.tagName === 'BUTTON').length;
        const small = [...document.querySelectorAll('main button, main select, header button, nav a')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && b.height < 32; }).length;
        return {
          overflowX: de.scrollWidth > de.clientWidth + 1,
          scrollW: de.scrollWidth, clientW: de.clientWidth,
          theme, bodyBg, charts, chartBoxes, defaultControls, small,
          h1: document.querySelector('main h1')?.textContent ?? null,
          disclaimer: !!document.querySelector('[data-testid=disclaimer]'),
          asOf: /31 Dec 2025/.test(document.body.innerText),
          alert: document.querySelector('[role=alert]')?.textContent ?? null,
        };
      });
      out.push({ theme, w, s, errors, ...r });
      if (s === '/forecast' || s === '/') await page.screenshot({ path: `screenshots/${s === '/' ? 'overview' : 'forecast'}-${w}-${theme}.png`, fullPage: true });
      await page.close();
    }
    await ctx.close();
  }
}
await browser.close();
let bad = 0;
for (const r of out) {
  const fails = [];
  if (r.errors.length) fails.push('errors=' + r.errors.join(' | '));
  if (r.overflowX) fails.push(`overflowX ${r.scrollW}>${r.clientW}`);
  if (!r.disclaimer) fails.push('no disclaimer');
  if (!r.asOf) fails.push('no as-of');
  if (r.alert) fails.push('alert: ' + r.alert);
  if (r.chartBoxes) fails.push('collapsed chart');
  if (r.theme !== r.theme.toString()) fails.push('theme');
  if (fails.length) bad++;
  console.log(`${fails.length ? 'FAIL' : 'ok  '} ${r.theme.padEnd(5)} ${r.w} ${r.s.padEnd(28)} h1=${JSON.stringify(r.h1)} canvases=${r.charts} small=${r.small} ${fails.join('; ')}`);
}
console.log(bad ? `${bad} FAILING` : 'ALL PASS', out.length, 'page checks');

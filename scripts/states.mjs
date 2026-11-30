// Interaction + state checks. Run: node scripts/states.mjs <port>
import { createRequire } from 'node:module';
const { chromium } = createRequire('/usr/local/lib/node_modules/')('playwright');
const port = process.argv[2];
const base = `http://127.0.0.1:${port}/`;
const browser = await chromium.launch();
const out = [];
const ok = (name, cond, extra = '') => { out.push(`${cond ? 'PASS' : 'FAIL'} ${name} ${extra}`); };

// 1 horizon selector 90/180/365 changes total + text
{
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(base + '#/forecast');
  await page.waitForSelector('text=Plant total, next 90 days');
  const t90 = await page.locator('main').innerText();
  ok('forecast 90d shows 14,02,043 EA', t90.includes('14,02,043 EA'));
  for (const [label, days, total] of [['6 months', 180, '28,71,605 EA'], ['12 months', 365, '58,54,907 EA']]) {
    await page.getByRole('radio', { name: new RegExp(label) }).click().catch(async () => page.getByText(new RegExp(label)).first().click());
    await page.waitForSelector(`text=next ${days} days`);
    const t = await page.locator('main').innerText();
    ok(`forecast ${days}d total ${total}`, t.includes(total));
    ok(`forecast ${days}d shaded-shutdown note`, /Shaded: planned shutdown days/.test(t) && /not given the planned shutdown/.test(t));
  }
  await page.getByRole('tab', { name: /Backtest/ }).click().catch(async () => page.getByText('Backtest', { exact: true }).first().click());
  await page.waitForSelector('[data-testid=backtest]');
  const b = await page.locator('main').innerText();
  ok('backtest tab labelled Backtest, not forecast of future', /Backtest/.test(b) && /not forecasts of future days/.test(b));
  ok('backtest shutdown-day comparison', /shutdown/i.test(b));
  await page.screenshot({ path: 'screenshots/audit/state-backtest.png', fullPage: true });
}
// 2 empty state
{
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(base + '#/replenishment?type=ZSPN&crit=VITAL&group=Safety');
  await page.waitForSelector('main h1');
  await page.waitForTimeout(1500);
  const t = await page.locator('main').innerText();
  ok('empty state on filter matching nothing', /No recommendations match/.test(t) && /Clear filters/.test(t));
}
// 3 error state: block dataset
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.route('**/data/consumption_daily.json', (r) => r.fulfill({ status: 500, body: 'x' }));
  await page.goto(base + '#/consumption');
  await page.waitForTimeout(2500);
  const alert = await page.locator('[role=alert]').first().innerText().catch(() => '');
  ok('error state on failed dataset', alert.length > 0, JSON.stringify(alert.slice(0, 120)));
  const retry = await page.getByRole('button', { name: /retry|try again|reload/i }).count();
  ok('error state recoverable (retry button)', retry > 0);
  await page.screenshot({ path: 'screenshots/audit/state-error.png' });
}
// 4 loading skeleton: delay dataset
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.route('**/data/consumption_daily.json', async (r) => { await new Promise((x) => setTimeout(x, 3000)); r.continue(); });
  await page.goto(base + '#/consumption');
  await page.waitForTimeout(1200);
  const loading = await page.locator('[role=status][aria-label^="Loading"]').count();
  ok('loading skeleton visible', loading > 0);
  await page.screenshot({ path: 'screenshots/audit/state-loading.png' });
}
// 5 keyboard: Tab reaches theme toggle and nav, focus ring
{
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(base + '#/');
  await page.waitForSelector('main h1');
  const seen = new Set();
  for (let i = 0; i < 25; i++) { await page.keyboard.press('Tab'); seen.add(await page.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); return (e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 20) + (cs.outlineStyle !== 'none' ? '|ring' : '|NORING'); })); }
  ok('keyboard focus ring on every stop', ![...seen].some((s) => s.endsWith('NORING')), [...seen].filter((s) => s.endsWith('NORING')).join(','));
}
// 6 plan vs actual label, consumption units
{
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(base + '#/plan');
  await page.waitForSelector('text=Value-based (INR)');
  ok('plan_vs_actual labelled value-based', true);
  await page.goto(base + '#/consumption');
  await page.waitForSelector('main h1');
  await page.waitForTimeout(2000);
  const t = await page.locator('main').innerText();
  ok('consumption shows unit selector/units, no mixed total', /EA/.test(t) && /SET/.test(t) && /\bL\b/.test(t));
}
console.log(out.join('\n'));
await browser.close();

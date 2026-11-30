// Interaction checks against the running preview. Run: node scripts/interact.mjs <port>
import { createRequire } from 'node:module';
const { chromium } = createRequire('/usr/local/lib/node_modules/')('playwright');
const port = process.argv[2];
const base = `http://127.0.0.1:${port}/#`;
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const res = [];
const check = (name, ok, detail = '') => { res.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${detail}`); };
const text = () => page.evaluate(() => document.body.innerText);
const go = async (h, sel = 'main h1') => { await page.goto(base + h); await page.waitForSelector(sel, { timeout: 30000 }); await page.waitForFunction(() => !document.querySelector('[role=status][aria-label^="Loading"]'), null, { timeout: 30000 }); await page.waitForTimeout(500); };

// KPI: plant vs All plants
await go('/');
let t = await text();
check('plant KPI gross value', /₹476\.80 Cr/.test(t));
await go('/?plant=ALL');
t = await text();
check('All plants KPI gross value = ALL_PLANTS row, not a sum', /₹1,013\.38 Cr/.test(t) && /not a sum of plants/.test(t), (t.match(/₹1,0\d\d\.\d\d Cr/) || [''])[0]);

// plant select via UI sets URL
await go('/');
await page.selectOption('select >> nth=0', '');
await page.waitForTimeout(300);
check('plant filter All plants lands in URL', /plant=ALL/.test(page.url()), page.url());

// Forecast horizon selector
await go('/forecast');
const totalsTxt = async () => (await page.locator('[data-testid=total-EA]').innerText()).replace(/\s+/g, ' ');
check('3 months EA total', /14,02,043 EA/.test(await totalsTxt()), await totalsTxt());
await page.getByRole('button', { name: /6 months/ }).click(); await page.waitForTimeout(400);
check('6 months EA total', /28,71,605 EA/.test(await totalsTxt()), await totalsTxt());
await page.getByRole('button', { name: /12 months/ }).click(); await page.waitForTimeout(400);
check('12 months EA total', /58,54,907 EA/.test(await totalsTxt()), await totalsTxt());
check('12 months SET + L totals', /2,54,615 SET/.test(await text()) && /2,55,146 L/.test(await text()));
check('horizon in URL', /h=365/.test(page.url()), page.url());
check('shutdown note shows both shutdowns at 12 months', /SD0049/.test(await text()) && /SD0050/.test(await text()) && /23 planned shutdown days/.test(await text()));
// material band
await page.getByLabel('Material (band and detail)').selectOption({ index: 1 }); await page.waitForTimeout(800);
check('material view says band', /Shaded band: lower 0\.1 to upper 0\.9/.test(await text()));
// backtest
await page.getByRole('button', { name: 'Backtest' }).click(); await page.waitForTimeout(800);
t = await text();
check('backtest labelled, with shutdown comparison', /not forecasts of future days/.test(t) && /Shutdown-day comparison \(backtest\)/.test(t) && /276\.60/.test(t) && /38\.45/.test(t));

// Consumption
await go('/consumption');
await page.getByRole('button', { name: 'L', exact: true }).click(); await page.waitForTimeout(600);
check('consumption unit switch', /\(L\)/.test(await text()));
await page.getByRole('button', { name: 'All history' }).click(); await page.waitForTimeout(600);
check('consumption all history = 1,461 days', /1,461/.test(await text()), '');
await page.getByRole('button', { name: 'Off' }).click(); await page.waitForTimeout(300);

// Empty states
await go('/inventory?group=FILTERS&crit=VITAL');
check('inventory empty state (group drilled, filters match nothing)', /No materials match the current filters/.test(await text()));
await go('/replenishment?group=FILTERS&crit=VITAL');
check('replenishment empty state', /No recommendations match/.test(await text()));
await go('/plan?group=NOPE');
check('plan empty state', /No plan rows match/.test(await text()));

// Replenishment sort + priority
await go('/replenishment');
await page.getByRole('button', { name: 'High', exact: true }).click(); await page.waitForTimeout(400);
t = await text();
check('replenishment High filter shows 6', /Recommendations\s*\n?\s*6/.test(t) && /High 6 · Medium 0 · Low 0/.test(t));
await page.getByRole('button', { name: /Recommended qty/ }).click(); await page.waitForTimeout(300);
check('replenishment sort sets aria-sort', (await page.locator('th[aria-sort=ascending], th[aria-sort=descending]').count()) === 1);

// Drill down
await go('/inventory');
await page.getByRole('button', { name: 'Filters', exact: true }).first().click(); await page.waitForTimeout(500);
check('drill to group', /Materials in Filters/.test(await text()) && /group=FILTERS/.test(page.url()));
await page.locator('tbody tr[tabindex="0"]').first().click(); await page.waitForTimeout(800);
check('drill to material detail', /Stock and classification/.test(await text()) && /Reorder recommendation/.test(await text()));
await page.waitForSelector('main canvas', { timeout: 20000 });
check('material detail shows backtest + forecast', /Backtest: actual vs predicted/.test(await text()) && /Forecast 2026 with band/.test(await text()));
await page.getByRole('button', { name: /^Filters$/ }).first().click().catch(() => {});

// Keyboard: tab reaches controls with visible focus ring
await go('/kpis');
await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
const ring = await page.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return { tag: e.tagName, outline: s.outlineStyle, w: s.outlineWidth }; });
check('keyboard focus ring visible', ring.outline !== 'none' && parseFloat(ring.w) >= 2, JSON.stringify(ring));
await page.locator('tbody tr[tabindex="0"]').first().focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(600);
check('scorecard row opens trend from keyboard', /monthly trend/.test(await text()));

// Theme toggle
await go('/');
await page.getByRole('button', { name: /Switch to dark theme/ }).click(); await page.waitForTimeout(300);
check('theme toggle sets data-theme=dark', (await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark');

// KPI colouring
await go('/kpis');
const tones = await page.evaluate(() => [...document.querySelectorAll('tbody tr')].map((r) => ({ k: r.querySelector('td')?.innerText.split('\n')[0], tones: [...r.querySelectorAll('[data-tone]')].map((e) => e.getAttribute('data-tone')) })));
const neutralRow = tones.find((r) => /gross inventory quantity/i.test(r.k));
check('neutral KPI (gross inventory quantity) never green/red', neutralRow && neutralRow.tones.every((x) => x === 'neutral'), JSON.stringify(neutralRow));
const dohRow = tones.find((r) => /days on hand/i.test(r.k));
check('lower_is_better KPI falling is good (days on hand)', dohRow && dohRow.tones[0] === 'good', JSON.stringify(dohRow));

check('no console/page errors', errs.length === 0, errs.join(' | '));
await browser.close();
console.log(res.every(Boolean) ? 'ALL PASS' : 'SOME FAIL', res.filter(Boolean).length + '/' + res.length);

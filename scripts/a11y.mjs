// Touch targets, contrast, skip/landmarks, bad material id, states on all routes.
// Run: node scripts/a11y.mjs <port>
import { createRequire } from 'node:module';
const { chromium } = createRequire('/usr/local/lib/node_modules/')('playwright');
const port = process.argv[2];
const base = `http://127.0.0.1:${port}/#`;
const browser = await chromium.launch();
const out = [];
const ok = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const routes = [['Overview', '/'], ['KPIs', '/kpis'], ['Inventory', '/inventory'], ['Material', '/inventory/HZL1000155'], ['Replenishment', '/replenishment'], ['Consumption', '/consumption'], ['Forecast', '/forecast'], ['Backtest', '/forecast?tab=backtest'], ['Plan', '/plan']];

const measure = () => {
  const parse = (c) => { const m = c.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = (el) => {
    let layers = [];
    for (let e = el; e; e = e.parentElement) {
      const c = parse(getComputedStyle(e).backgroundColor);
      if (c.a > 0) layers.push(c);
      if (c.a >= 1) break;
    }
    let base = { r: 255, g: 255, b: 255 };
    if (!layers.length || layers[layers.length - 1].a < 1) base = parse(getComputedStyle(document.body).backgroundColor);
    for (const l of layers.reverse()) base = { r: base.r * (1 - l.a) + l.r * l.a, g: base.g * (1 - l.a) + l.g * l.a, b: base.b * (1 - l.a) + l.b * l.a };
    return base;
  };
  const small = [], low = [];
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  document.querySelectorAll('a[href], button, select, input, [role=tab], [role=button], [tabindex="0"]').forEach((e) => {
    if (!vis(e) || e.closest('.echarts-for-react, canvas') || e.classList.contains('sr-only')) return;
    const r = e.getBoundingClientRect();
    if (r.height < 39.5 || r.width < 39.5) small.push(`${e.tagName}:${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 24)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  });
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (walker.nextNode()) {
    const t = walker.currentNode; const e = t.parentElement;
    if (!e || !t.textContent.trim() || seen.has(e) || !vis(e) || e.closest('canvas, svg, script, style')) continue;
    seen.add(e);
    const cs = getComputedStyle(e); const fg = parse(cs.color); const bg = bgOf(e);
    const fa = fg.a; const f = { r: fg.r * fa + bg.r * (1 - fa), g: fg.g * fa + bg.g * (1 - fa), b: fg.b * fa + bg.b * (1 - fa) };
    const L1 = lum(f), L2 = lum(bg); const cr = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight) >= 700;
    const need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
    if (cr < need) low.push(`${t.textContent.trim().slice(0, 28)} ${cr.toFixed(2)}<${need}`);
  }
  return { small, low };
};

for (const theme of ['light', 'dark']) {
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme, hasTouch: w < 500 });
    const page = await ctx.newPage();
    const errs = [];
    page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    page.on('pageerror', (e) => errs.push(String(e)));
    for (const [name, r] of routes) {
      await page.goto(base + r);
      await page.waitForSelector('main h1');
      await page.waitForFunction(() => !document.querySelector('[role=status][aria-label^="Loading"]'));
      await page.waitForTimeout(800);
      const { small, low } = await page.evaluate(measure);
      const tag = `${name} ${w} ${theme}`;
      ok(`${tag} targets>=40`, small.length === 0, small.slice(0, 4).join(' | '));
      ok(`${tag} contrast`, low.length === 0, low.slice(0, 4).join(' | '));
    }
    ok(`console errors ${w} ${theme}`, errs.length === 0, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
}
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await page.goto(base + '/inventory/NOPE_123');
await page.waitForSelector('main');
await page.waitForTimeout(1200);
const txt = await page.locator('main').innerText();
ok('unknown material shows specific message', /not in materials|not found/i.test(txt), txt.replace(/\s+/g, ' ').slice(0, 140));
const links = await page.locator('main a, main button').count();
ok('unknown material offers a way back', links > 0, `links=${links}`);
console.log(out.join('\n'));
console.log(`${out.filter((l) => l.startsWith('PASS')).length}/${out.length} pass`);
await browser.close();

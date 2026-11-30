// Design audit: every screen x {1440, 390} x {light, dark}. Run: node scripts/audit.mjs <port>
// Reports: horizontal overflow, elements poking out of the viewport, interactive targets < 40px,
// text contrast < 4.5:1, controls with browser-default styling, missing focus ring, and screenshots.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/usr/local/lib/node_modules/')('playwright');
const port = process.argv[2];
const only = process.argv[3];
const screens = ['/', '/kpis', '/inventory', '/inventory?group=INSTRUMENTATION', '/inventory/HZL1000155', '/replenishment', '/consumption', '/forecast', '/forecast?tab=backtest', '/plan'];
mkdirSync('screenshots/audit', { recursive: true });
const browser = await chromium.launch();
let bad = 0;
for (const theme of ['light', 'dark']) {
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme });
    for (const s of screens) {
      if (only && !s.startsWith(only)) continue;
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      await page.goto(`http://127.0.0.1:${port}/#${s}`);
      await page.waitForSelector('main h1, main [role=alert]', { timeout: 30000 });
      await page.waitForFunction(() => !document.querySelector('[role=status][aria-label^="Loading"]'), null, { timeout: 30000 });
      await page.waitForTimeout(800);
      const r = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const parse = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[, /]+/).map(Number); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
        const bgOf = (el) => { let e = el; let acc = []; while (e) { const p = parse(getComputedStyle(e).backgroundColor); if (p && p.a > 0) { acc.push(p); if (p.a >= 0.99) break; } e = e.parentElement; } let base = [255, 255, 255]; if (!acc.length || acc[acc.length - 1].a < 0.99) base = getComputedStyle(document.documentElement).colorScheme.includes('dark') ? [2, 6, 23] : [255, 255, 255]; for (let i = acc.length - 1; i >= 0; i--) base = base.map((v, k) => v * (1 - acc[i].a) + acc[i].c[k] * acc[i].a); return base; };
        const overflowers = [...document.querySelectorAll('main *, header *, aside *')].filter((e) => { const b = e.getBoundingClientRect(); if (!b.width || !b.height) return false; if (e.closest('[data-scroll], .overflow-x-auto, .overflow-auto, [role=region], canvas, svg')) return false; return b.right > vw + 1; }).slice(0, 5).map((e) => e.tagName + '.' + String(e.className).slice(0, 50));
        const small = [...document.querySelectorAll('a[href], button, select, input, [role=tab], [role=button], summary')].filter((e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && (b.height < 40 || b.width < 40) && !e.closest('table'); }).slice(0, 8).map((e) => `${e.tagName}:${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 24)}:${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`);
        const lowContrast = [];
        const seen = new Set();
        for (const e of document.querySelectorAll('main *, header *, aside *, footer *')) {
          if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
          const cs = getComputedStyle(e); const fg = parse(cs.color); if (!fg) continue;
          const bg = bgOf(e); const fgc = fg.c.map((v, k) => v * fg.a + bg[k] * (1 - fg.a));
          const l1 = lum(fgc), l2 = lum(bg); const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
          const size = parseFloat(cs.fontSize); const need = size >= 24 || (size >= 18.66 && +cs.fontWeight >= 700) ? 3 : 4.5;
          const key = e.tagName + cs.color + cs.fontSize + Math.round(ratio * 10);
          if (ratio < need && !seen.has(key)) { seen.add(key); lowContrast.push(`${(e.textContent || '').trim().slice(0, 28)} ${ratio.toFixed(2)}`); }
        }
        const serif = [...document.querySelectorAll('body *')].some((e) => /^(Times|serif)/i.test(getComputedStyle(e).fontFamily));
        const defaults = [...document.querySelectorAll('button, select, input')].filter((e) => { const cs = getComputedStyle(e); return cs.borderTopStyle === 'outset' || cs.borderTopStyle === 'inset' || (e.tagName !== 'INPUT' && cs.backgroundColor === 'rgb(239, 239, 239)'); }).length;
        return { scrollW: document.documentElement.scrollWidth, vw, overflowers, small, lowContrast: lowContrast.slice(0, 8), serif, defaults, h1: document.querySelector('main h1')?.textContent, alert: document.querySelector('main [role=alert]')?.textContent?.slice(0, 80) ?? null };
      });
      // focus ring check on first focusable control in main
      await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
      const focus = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return 'none'; const cs = getComputedStyle(e); return cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2 ? 'ring' : (cs.boxShadow !== 'none' ? 'shadow' : 'MISSING'); });
      await page.screenshot({ path: `screenshots/audit/${s.replace(/[^a-z0-9]+/gi, '_')}-${w}-${theme}.png`, fullPage: true });
      const fails = [];
      if (r.scrollW > r.vw + 1) fails.push(`overflowX ${r.scrollW}>${r.vw}`);
      if (r.overflowers.length) fails.push('poking:' + r.overflowers.join(','));
      if (r.small.length) fails.push('small:' + r.small.join(' | '));
      if (r.lowContrast.length) fails.push('contrast:' + r.lowContrast.join(' | '));
      if (r.serif) fails.push('serif');
      if (r.defaults) fails.push('defaultControls=' + r.defaults);
      if (focus === 'MISSING') fails.push('focus');
      if (errors.length) fails.push('errors:' + errors.join('|'));
      if (r.alert) fails.push('alert:' + r.alert);
      if (fails.length) bad++;
      console.log(`${fails.length ? 'FAIL' : 'ok  '} ${theme} ${w} ${s} [${r.h1}] focus=${focus} ${fails.join(' ;; ')}`);
      await page.close();
    }
    await ctx.close();
  }
}
await browser.close();
console.log(bad ? `${bad} FAILING` : 'ALL PASS');

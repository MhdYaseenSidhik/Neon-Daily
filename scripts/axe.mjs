// axe-core WCAG 2.2 AA + heading structure + landmarks + status/names + reflow + strings dump.
// Run: node scripts/axe.mjs <port>
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire('/usr/local/lib/node_modules/')('playwright');
const axeSrc = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
const port = process.argv[2];
const base = `http://127.0.0.1:${port}/#`;
const routes = [['Overview', '/'], ['KPIs', '/kpis'], ['Inventory', '/inventory'], ['Material', '/inventory/HZL1000155'], ['Replenishment', '/replenishment'], ['Consumption', '/consumption'], ['Forecast', '/forecast'], ['Backtest', '/forecast?tab=backtest'], ['Plan', '/plan']];
const browser = await chromium.launch();
const out = [];
const ok = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const strings = {};
for (const theme of ['light', 'dark']) {
  for (const [w, h] of [[1440, 900], [390, 844], [320, 700]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme });
    const page = await ctx.newPage();
    for (const [name, r] of routes) {
      await page.goto(base + r);
      await page.waitForSelector('main h1');
      await page.waitForFunction(() => !document.querySelector('[role=status][aria-label^="Loading"]'));
      await page.waitForTimeout(700);
      const tag = `${name} ${w} ${theme}`;
      if (w !== 320) {
        await page.evaluate(axeSrc);
        const res = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
        ok(`${tag} axe`, res.violations.length === 0, res.violations.map((v) => `${v.id}(${v.nodes.length}):${v.nodes[0].target.join(' ')}`).slice(0, 3).join(' | '));
      }
      const s = await page.evaluate(() => {
        const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((e) => +e.tagName[1]);
        let skip = false; for (let i = 1; i < hs.length; i++) if (hs[i] - hs[i - 1] > 1) skip = true;
        return {
          h1: hs.filter((x) => x === 1).length, skip,
          mains: document.querySelectorAll('main').length, navs: document.querySelectorAll('nav').length,
          scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          unnamed: [...document.querySelectorAll('button,select,input,a[href]')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && !(e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.textContent.trim() || (e.labels && e.labels.length) || e.title); }).length,
          charts: [...document.querySelectorAll('[role=img]')].filter((e) => !e.getAttribute('aria-label')).length,
          text: document.querySelector('main').innerText.replace(/\n+/g, ' | ').slice(0, 1400),
        };
      });
      ok(`${tag} one h1, no skipped levels`, s.h1 === 1 && !s.skip, `h1=${s.h1} skip=${s.skip}`);
      ok(`${tag} landmarks`, s.mains === 1 && s.navs >= 1, `main=${s.mains} nav=${s.navs}`);
      ok(`${tag} no reflow scroll`, s.scroll <= 0, `scroll=${s.scroll}`);
      ok(`${tag} names`, s.unnamed === 0 && s.charts === 0, `unnamed=${s.unnamed} charts=${s.charts}`);
      if (theme === 'light' && w === 1440) strings[name] = s.text;
    }
    // first Tab stop is a skip link
    await page.goto(base + '/');
    await page.waitForSelector('main h1');
    await page.keyboard.press('Tab');
    const first = await page.evaluate(() => (document.activeElement?.textContent || '').trim().toLowerCase().slice(0, 30));
    ok(`skip link first Tab ${w} ${theme}`, /skip/.test(first), first);
    await ctx.close();
  }
}
writeFileSync('docs/strings-dump.json', JSON.stringify(strings, null, 1));
console.log(out.filter((l) => !l.startsWith('PASS')).join('\n'));
console.log(`${out.filter((l) => l.startsWith('PASS')).length}/${out.length} pass`);
await browser.close();

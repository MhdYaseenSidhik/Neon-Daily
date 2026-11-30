import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire('/usr/local/lib/node_modules/')('playwright');
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
let out = '';
for (const s of ['/', '/kpis', '/inventory', '/replenishment', '/consumption', '/forecast?horizon=365', '/forecast?tab=backtest', '/plan']) {
  await p.goto('http://127.0.0.1:41000/#' + s); await p.waitForSelector('main h1'); await p.waitForTimeout(2200);
  const head = await p.locator('header').first().innerText().catch(() => '');
  const t = await p.locator('main').innerText();
  const hs = await p.evaluate(() => [...document.querySelectorAll('main table')].map((t) => ({ w: t.getBoundingClientRect().width, wrap: t.parentElement.scrollWidth > t.parentElement.clientWidth ? 'h-scroll-in-region' : 'fits', region: t.parentElement.getAttribute('role') + '/' + t.parentElement.getAttribute('aria-label') })));
  out += `\n===== ${s}\nHEADER: ${head.replace(/\n+/g, ' | ')}\nTABLES: ${JSON.stringify(hs)}\n${t.replace(/\n{2,}/g, '\n').slice(0, 2600)}\n`;
}
writeFileSync('screenshots/audit/text-dump.txt', out); await b.close(); console.log(out.length);

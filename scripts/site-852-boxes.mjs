// Plan item 852 probe: boxes of the given selectors (SEL, comma list) at VWxVH on URL.
import { chromium } from '@playwright/test';
const b = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {});
const p = await b.newPage({ viewport: { width: +(process.env.VW || 390), height: +(process.env.VH || 844) } });
await p.goto('http://localhost:' + (process.env.PORT || 4190) + (process.env.URL || '/games/'));
await p.waitForTimeout(2500);
for (const s of (process.env.SEL || 'body > *').split(',')) {
  const r = await p.$$eval(s, (els) => els.slice(0, 6).map((e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 30)} ${Math.round(b.top)}-${Math.round(b.bottom)} h${Math.round(b.height)} m${cs.marginTop}/${cs.marginBottom} p${cs.paddingTop}/${cs.paddingBottom}`; }));
  console.log(s, '|\n  ' + r.join('\n  '));
}
await b.close();

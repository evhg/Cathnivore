// Plan item 852 probe: the phone hero's children in order, with display and order.
import { chromium } from '@playwright/test';
const b = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {});
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
await p.goto('http://localhost:' + (process.env.PORT || 4190) + '/');
await p.waitForTimeout(2500);
console.log(await p.evaluate(() => {
  const out = [];
  const walk = (el, d) => { if (d > 3) return; for (const c of el.children) { const cs = getComputedStyle(c); const b = c.getBoundingClientRect(); out.push(`${'  '.repeat(d)}${c.tagName.toLowerCase()}.${String(c.className).slice(0, 40)} ${cs.display} order${cs.order} ${Math.round(b.top)}-${Math.round(b.bottom)}`); if (b.top < 900) walk(c, d + 1); } };
  walk(document.querySelector('.hero'), 0); return out.join('\n');
}));
await b.close();

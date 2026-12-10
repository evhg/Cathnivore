// Plan item 960 line 7 probe: the desktop Setup preview board's region names: rendered height, scale, plaques (dist/ on :4173).
// node scripts/cath-960-setup-names.mjs <out.png>
import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.goto('http://localhost:4173/cathnivore/')
await p.getByText('Quick Game').click()
await p.waitForTimeout(2500)
console.log(JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('svg text')].filter((t) => /Highmoor|Saltmarsh|Brindle|Shingle|Oakvale|Rivermead|Kingsmarket/.test(t.textContent)).slice(0, 8).map((t) => { const r = t.getBoundingClientRect(); const svg = t.ownerSVGElement; return { k: Math.round(t.getScreenCTM().a * 100) / 100, plaque: (() => { const pl = t.previousElementSibling; if (!pl) return null; const q = pl.getBoundingClientRect(); return [q.width, q.height].map(Math.round).concat(pl.tagName) })(), t: t.textContent, h: Math.round(r.height * 10) / 10, fs: getComputedStyle(t).fontSize, cls: t.className.baseVal, svg: svg.className.baseVal, box: [r.left, r.top].map(Math.round) } }))))
await p.screenshot({ path: process.argv[2] })
await b.close()

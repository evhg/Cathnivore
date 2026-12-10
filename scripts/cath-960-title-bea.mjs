// Plan item 960 line 6 probe: the phone title's Bea's drawing against the board picture's Saltmarsh badge (dist/ on :4173).
// node scripts/cath-960-title-bea.mjs <out.png> [w h]
import { chromium } from 'playwright'
const [out, w = 390, h = 844] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: true, isMobile: true })
await p.goto('http://localhost:4173/cathnivore/'); await p.waitForTimeout(3000)
console.log(JSON.stringify(await p.evaluate(() => { const r = (e) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(Math.round) }; return { bea: r(document.querySelector('.title-bea')), board: r(document.querySelector('.title-map-wrap')), scrollW: document.documentElement.scrollWidth } })))
await p.screenshot({ path: out, clip: { x: 80, y: 300, width: +w - 80, height: 260 } })
await b.close()

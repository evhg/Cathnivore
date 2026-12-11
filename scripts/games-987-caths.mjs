// Plan item 987 probe: every drawn Cath on /games/ (its holder, top, height) at P and D.
import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
const p = await b.newPage({ viewport: vp })
await p.goto('http://localhost:4186/games/'); await p.waitForTimeout(2500)
console.log(vp.width, JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('svg.cath')].map((e) => { const r = e.getBoundingClientRect(); return [e.parentElement.id || e.parentElement.className, Math.round(r.top), Math.round(r.height), getComputedStyle(e).display] }))))
}
await b.close()

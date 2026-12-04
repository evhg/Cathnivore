// Plan item 835: the phone layout in every mode (and the first-visit lesson), with the board's and the hexes' boxes.
import { chromium } from '@playwright/test'
const out = process.argv[2] ?? 'm835'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })
const p = await c.newPage()
await p.clock.setFixedTime(new Date('2026-11-17T10:00:00Z'))
await p.goto('http://localhost:4180/runnel/')
await p.waitForTimeout(2500)
await p.screenshot({ path: `${out}-lesson.png` })
await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, climbDone: true, seenHelp: true })))
for (const tab of ['practice', 'orchard', 'weekly']) {
  await p.goto('http://localhost:4180/runnel/'); await p.waitForTimeout(1500)
  await p.click(`#tab-${tab}`); await p.waitForTimeout(2000)
  await p.screenshot({ path: `${out}-${tab}.png` })
  console.log(tab, JSON.stringify(await p.evaluate(() => {
    const bx = (s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? [r.left, r.top, r.right, r.bottom].map(Math.round) : null }
    let lo = 1e9, hi = 0, w = 1e9
    for (const t of document.querySelectorAll('#board polygon.tile')) { const r = t.getBoundingClientRect(); lo = Math.min(lo, r.top); hi = Math.max(hi, r.bottom); w = Math.min(w, r.width) }
    return { board: bx('#board'), hud: bx('.hud'), host: bx('.host-line'), hexY: [lo, hi].map(Math.round), hexW: Math.round(w) }
  })))
}
await b.close()

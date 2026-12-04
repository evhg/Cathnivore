// Plan item 835: the phone board's room. Shoots P (390x844) and D (1440x900) and lists the chrome rows and the board box.
import { chromium } from '@playwright/test'
const out = process.argv[2] ?? 'r835'
const port = process.env.PORT ?? '4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h, mob] of [[390, 844, true], [1440, 900, false], [375, 667, true]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, deviceScaleFactor: 1 })
  const p = await c.newPage()
  await p.clock.setFixedTime(new Date('2026-11-17T10:00:00Z'))
  await p.goto(`http://localhost:${port}/runnel/`)
  await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, climbDone: true, seenHelp: true })))
  await p.goto(`http://localhost:${port}/runnel/`); await p.waitForTimeout(2500)
  await p.screenshot({ path: `${out}-${w}.png` })
  console.log(w, h, JSON.stringify(await p.evaluate(() => {
    const box = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round) }
    const o = {}
    for (const s of ['header', '.tabs', '[role=tablist]', '.week-chip', '.weekchip', '.stats', '#board', '#board svg', '.foot', '.hint', '.host', '.almanac', '.weekstrip']) o[s] = box(s)
    const cells = [...document.querySelectorAll('.tiles > g.cell')]
    o.cells = cells.length
    if (cells[0]) { const r = cells[0].getBoundingClientRect(); o.cell0 = [r.width, r.height].map(Math.round) }
    o.body = [...document.body.children].map(e => { const r = e.getBoundingClientRect(); return e.tagName + '.' + e.className + ' ' + [r.top, r.bottom].map(Math.round) })
    return o
  })))
  await c.close()
}
await b.close()

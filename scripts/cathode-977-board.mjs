// Plan item 977 line 5: the case board (the loading view) at 1440x900: Cath's map label against the red string.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[1440, 900], [1280, 800]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'high' })))
  await p.goto(`${base}/nightshift/?play&class=ghost`)
  await p.waitForSelector('.dmap-t-cath', { timeout: 120000 })
  await p.waitForTimeout(6000)
  const r = await p.evaluate(() => {
    const lab = document.querySelector('.dmap-t-cath').getBoundingClientRect()
    const path = document.querySelector('.ld-string-red')
    const svg = path.ownerSVGElement.getBoundingClientRect()
    const len = path.getTotalLength()
    let hits = 0
    for (let i = 0; i <= 400; i++) { const q = path.getPointAtLength((len * i) / 400); const x = svg.left + q.x, y = svg.top + q.y; if (x >= lab.left - 1 && x <= lab.right + 1 && y >= lab.top - 1 && y <= lab.bottom + 1) hits++ }
    return { label: [lab.left, lab.top, lab.right, lab.bottom].map(Math.round), hits }
  })
  console.log(w, JSON.stringify(r))
  await p.screenshot({ path: `${process.env.OUT ?? '.'}/ns-977-board-${w}.png`, timeout: 150000 })
  await p.close()
}
await b.close()

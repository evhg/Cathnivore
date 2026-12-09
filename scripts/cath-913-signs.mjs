// Plan item 913 line 2: the gaps between region signs (with their status discs) on the phone game board.
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4175'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[390, 844], [360, 780], [430, 932]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })
  await p.goto(`${base}/cathnivore/?e2eHandFan=1`); await p.waitForTimeout(1200)
  await p.getByText('Quick Game').click(); await p.waitForTimeout(800)
  await p.getByRole('button', { name: 'Start' }).click(); await p.waitForTimeout(2500)
  const boxes = await p.evaluate(() => [...document.querySelectorAll('.game svg.map .region-sign')].map((g) => {
    const r = g.getBoundingClientRect(); return { n: g.querySelector('.region-name')?.textContent, x1: r.left, x2: r.right, y1: r.top, y2: r.bottom }
  }))
  const gaps = []
  for (const a of boxes) for (const c of boxes) {
    if (a === c || c.x1 < a.x1) continue
    if (Math.min(a.y2, c.y2) - Math.max(a.y1, c.y1) > 4) gaps.push(`${a.n}|${c.n} ${(c.x1 - a.x2).toFixed(1)}`)
  }
  console.log(w, gaps.join('; '))
  if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/game-${w}.png` })
  await p.close()
}
await b.close()

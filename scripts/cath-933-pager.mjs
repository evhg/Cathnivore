// Plan item 933 line 3: on a phone the hand's count plate against the resource bar above it (boxes, overlap).
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4175'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[390, 844], [360, 780], [430, 932]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
  await p.goto(`${base}/cathnivore/?e2eHandFan=1`); await p.waitForTimeout(1200)
  await p.getByText('Quick Game').click(); await p.waitForTimeout(800)
  await p.getByRole('button', { name: 'Start' }).click(); await p.waitForTimeout(2500)
  const r = await p.evaluate(() => {
    const box = (s) => { const e = document.querySelector(s); if (!e) return null; const q = e.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)] }
    const plate = box('.hand-count:not([hidden])')
    const above = [...document.querySelectorAll('.game *')].filter((e) => { const q = e.getBoundingClientRect(); return plate && q.height > 8 && q.height < 80 && q.bottom > plate[1] && q.top < plate[1] && q.right > plate[0] && q.left < plate[2] && !e.closest('.hand-count') && !e.closest('.action-tray') }).slice(0, 4).map((e) => [e.className?.baseVal ?? e.className, Math.round(e.getBoundingClientRect().bottom)])
    return { plate, above }
  })
  console.log(w, JSON.stringify(r))
  if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/pager-${w}.png` })
  await p.close()
}
await b.close()

// Plan item 813: the board's pieces measured per region (CSS px) beside the landmark, at P and D.
// Usage: a dist-site preview on :4180, then node scripts/cathnivore-813-probe.mjs
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [s, opts] of Object.entries({ P: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, D: { viewport: { width: 1440, height: 900 } } })) {
  const p = await b.newPage(opts)
  await p.goto(`${base}/cathnivore/?e2eHandFan=1`); await p.waitForTimeout(1200)
  await p.getByText('Quick Game').click(); await p.waitForTimeout(600)
  await p.getByRole('button', { name: 'Start' }).click(); await p.waitForTimeout(2500)
  const rows = await p.evaluate(() => [...document.querySelectorAll('g[data-region]')].map((g) => {
    const bx = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] }
    const lm = g.querySelector('.board-landmark')
    return { id: g.dataset.region, landmark: lm ? bx(lm) : null, pieces: [...g.querySelectorAll('.piece-slot')].map((e) => [e.dataset.piece, ...bx(e)]) }
  }))
  console.log(s); for (const r of rows) console.log(' ', r.id, 'landmark', JSON.stringify(r.landmark), JSON.stringify(r.pieces))
  await p.close()
}
await b.close()

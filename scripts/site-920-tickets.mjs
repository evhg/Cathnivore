// Plan item 920: /games/'s market tickets, fresh and with seeded saves (a solved Runnel, a won Market, two names
// crossed off), at D. Usage: BASE=http://localhost:4175 OUT=<dir> node scripts/site-920-tickets.mjs
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4175'
const out = process.env.OUT ?? 'e2e/screenshots/s920'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const seeded of [false, true]) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  await p.goto(`${base}/games/`)
  if (seeded) await p.evaluate(() => {
    const d = new Date().toISOString().slice(0, 10)
    localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, climbDone: true, seenHelp: true, results: { [d]: { taps: 31, par: 70 } } }))
    localStorage.setItem('cathnivore:daily', JSON.stringify({ results: { [d]: { won: true } } }))
    localStorage.setItem('cathode.save', JSON.stringify({ jobsDone: ['a', 'b'] }))
  })
  await p.goto(`${base}/games/`); await p.waitForTimeout(4000)
  const r = await p.evaluate(() => [...document.querySelectorAll('.stall-slate a')].map((a) => { const q = a.getBoundingClientRect(); return [a.dataset.game, a.dataset.state, Math.round(q.width), Math.round(q.height)] }))
  console.log(seeded ? 'seeded' : 'fresh', JSON.stringify(r))
  const s = await p.locator('.stall-slate').boundingBox()
  if (s) await p.screenshot({ path: `${out}/slate-${seeded ? 'seeded' : 'fresh'}.png`, clip: { x: s.x - 20, y: s.y - 20, width: s.width + 40, height: s.height + 40 } })
  await p.close()
}
await b.close()

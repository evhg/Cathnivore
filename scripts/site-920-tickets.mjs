// Plan item 920: /games/'s market tickets, fresh and with seeded saves (a solved Runnel, a won Market, two names
// crossed off), at D and (seeded) P. Usage: BASE=http://localhost:4175 OUT=<dir> node scripts/site-920-tickets.mjs
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4175'
const out = process.env.OUT ?? 'e2e/screenshots/s920'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [size, seeded] of [['D', false], ['D', true], ['P', true]]) {
  const p = await b.newPage(size === 'P' ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } })
  await p.goto(`${base}/games/`)
  if (seeded) await p.evaluate(() => {
    const d = new Date().toISOString().slice(0, 10)
    localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, climbDone: true, seenHelp: true, results: { [d]: { taps: 31, par: 70 } } }))
    localStorage.setItem('cathnivore:daily', JSON.stringify({ results: { [d]: { won: true } } }))
    localStorage.setItem('cathode.save', JSON.stringify({ jobsDone: ['a', 'b'] }))
  })
  await p.goto(`${base}/games/`); await p.waitForTimeout(4000)
  const r = await p.evaluate(() => [...document.querySelectorAll('.stall-slate a, .today-tag')].filter((a) => a.getBoundingClientRect().height > 0).map((a) => { const q = a.getBoundingClientRect(); return [a.dataset.game, a.dataset.state, Math.round(q.width), Math.round(q.height)] }))
  console.log(size, seeded ? 'seeded' : 'fresh', JSON.stringify(r))
  const s = await p.locator(size === 'P' ? '.today-board' : '.stall-slate').boundingBox()
  if (s) await p.screenshot({ path: `${out}/slate-${size}-${seeded ? 'seeded' : 'fresh'}.png`, clip: { x: Math.max(0, s.x - 10), y: Math.max(0, s.y - 10), width: Math.min(s.width + 20, size === 'P' ? 390 : 1440), height: s.height + 20 } })
  await p.close()
}
await b.close()

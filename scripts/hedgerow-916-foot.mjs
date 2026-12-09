// Plan item 916 part 4: at D, does a depot's building (or its board) run under the bottom bar or past the canvas?
// Usage: SITE_URL=http://localhost:4175 [LEVELS=27,34] [OUT=dir] node scripts/hedgerow-916-foot.mjs
import { chromium } from '@playwright/test'
const base = process.env.SITE_URL ?? 'http://localhost:4175'
const levels = (process.env.LEVELS ?? '27').split(',').map(Number)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of (process.env.SIZES ?? '1440x900').split(',').map((s) => s.split('x').map(Number))) for (const lv of levels) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
  await p.evaluate((lv) => {
    const stars = Object.fromEntries(Array.from({ length: lv - 1 }, (_, i) => [String(i + 1), 3]))
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { [lv]: true }, seen: {}, tips: { all: true } }))
  }, lv)
  await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=${lv}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60_000 }); await p.waitForTimeout(1500)
  // (GOING=1: send the round, so the boards read 'N to go', the widest they get)
  if (process.env.GOING) { await p.evaluate(() => window.hedgerow.sendWave(window.hedgerow.game())); await p.waitForTimeout(1500) }
  const r = await p.evaluate(() => {
    const box = (e) => { const q = e.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)] }
    const canvas = document.querySelector('canvas'); const bars = [...document.querySelectorAll('.bottom, .hud-bottom, #dock, .dock, .shop, #shop, footer')].filter((e) => e.getBoundingClientRect().height > 0)
    return { canvas: box(canvas), bars: bars.map((e) => [e.id || e.className.split(' ')[0], ...box(e)]), depots: [...document.querySelectorAll('.depot')].map((d) => { const bd = d.querySelector('.depot-board'); const r = d.getBoundingClientRect(), q = bd?.getBoundingClientRect(); return [d.dataset.depot, d.dataset.dock ?? '', ...box(d), bd ? box(bd) : null, q ? +(q.width / r.width).toFixed(2) : null] }) }
  })
  console.log(w, lv, JSON.stringify(r))
  if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/foot-${lv}-${w}${process.env.GOING ? '-going' : ''}.png` })
  await p.close()
}
await b.close()

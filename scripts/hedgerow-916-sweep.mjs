// Plan item 916 (5) probe: every act 1-4 level (1-40) in 2D at P and D, round 1 under way, a tower on every cell
// that takes one: does a depot's board overlap a tower (a slot) or another depot? PORT=4175, SIZES=P,D, FROM, TO.
import { chromium } from 'playwright'
const port = process.env.PORT ?? '4175'
const sizes = { P: { width: 390, height: 844 }, D: { width: 1440, height: 900 } }
const from = Number(process.env.FROM ?? 1), to = Number(process.env.TO ?? 40)
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
const stars = Object.fromEntries(Array.from({ length: 41 }, (_, i) => [String(i + 1), 3]))
const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
const ov = (a, b) => Math.max(0, Math.min(a.x + a.w - 1, b.x + b.w) - Math.max(a.x + 1, b.x)) * Math.max(0, Math.min(a.y + a.h - 1, b.y + b.h) - Math.max(a.y + 1, b.y))
for (const sz of (process.env.SIZES ?? 'P,D').split(',')) {
  const page = await browser.newPage({ viewport: sizes[sz] })
  for (let level = from; level <= to; level++) {
    try {
      await page.goto(`http://localhost:${port}/hedgerow/?sandbox=1&2d`)
      await page.evaluate(([s, t, l]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [l]: true }, seen: {}, tips: t })), [stars, tips, level])
      await page.goto(`http://localhost:${port}/hedgerow/?sandbox=1&2d&level=${level}`)
      await page.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
      await page.addStyleTag({ content: '#intro { display: none !important; }' })
      await page.evaluate(() => {
        const h = window.hedgerow, g = h.game()
        for (let r = 0; r < g.level.rows; r++) for (let c = 0; c < g.level.cols; c++) h.place(g, g.level.towers[0], c, r)
        h.sendWave(g, true)
      })
      await page.waitForTimeout(1800)
      const f = await page.evaluate(() => {
        const d = window.hedgerow.field2d()
        const cv = document.getElementById('canvas').getBoundingClientRect()
        const rel = (e) => { const b = e.getBoundingClientRect(); return b.width ? { x: b.left - cv.left, y: b.top - cv.top, w: b.width, h: b.height } : null }
        const deps = [...document.querySelectorAll('.depot')].map((dep) => ({ board: dep.querySelector('.depot-board') && rel(dep.querySelector('.depot-board')), shed: dep.querySelector(':scope > svg') && rel(dep.querySelector(':scope > svg')) }))
        return { deps, towers: d?.towers ?? [] }
      })
      const bad = []
      f.deps.forEach((d, i) => {
        if (!d.board) return
        const hit = f.towers.filter((tw) => ov(d.board, tw) > 2); const t = hit.length
        const o = f.deps.filter((e, j) => j !== i && e.shed && ov(d.board, e.shed) > 2).length
        if (t || o) bad.push(`depot ${i}: ${t} towers, ${o} depots` + (process.env.VERBOSE ? ` board ${JSON.stringify(d.board)} shed ${JSON.stringify(d.shed)} hits ${JSON.stringify(hit.map((tw) => [tw, Math.round(ov(d.board, tw))]))}` : ""))
      })
      if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/sweep-l${level}-${sz}.png` })
      console.log(sz, level, f.deps.length, 'depots', f.towers.length, 'towers', bad.length ? 'OVERLAP ' + bad.join('; ') : 'ok')
    } catch (e) {
      console.log(sz, level, 'ERROR', String(e).slice(0, 120))
    }
  }
  await page.close()
}
await browser.close()

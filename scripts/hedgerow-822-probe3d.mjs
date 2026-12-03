// Plan item 822: on l27/l34 in 3D (sandbox, 12 towers by the lane, four rounds sent) count frames where a convoy badge or
// column chip, or Cath's line, stands on a tower's box. Usage: preview dist-site on :4180;
//   node scripts/hedgerow-822-probe3d.mjs [level] [P|D] [shotsDir]
import { chromium } from '@playwright/test'
const [level = '34', size = 'D', shots] = process.argv.slice(2)
const vp = size === 'P' ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 } }
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await (await b.newContext(vp)).newPage()
const base = 'http://localhost:' + (process.env.PORT ?? 4180)
const stars = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [String(i + 1), 3]))
const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
await p.goto(`${base}/hedgerow/?sandbox=1`)
await p.evaluate(([s, t, l]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [l]: true }, seen: {}, tips: t })), [stars, tips, Number(level)])
await p.goto(`${base}/hedgerow/?sandbox=1&level=${level}`)
await p.waitForFunction(() => !!window.hedgerow?.game() && typeof window.hedgerow.renderer()?.towerRects === 'function', null, { timeout: 120000 })
await p.addStyleTag({ content: '#intro { display: none !important; }' })
await p.evaluate(() => {
  const h = window.hedgerow, g = h.game()
  const path = [...g.level.path, ...(g.level.path2 ?? [])]
  const near = (c, r) => Math.min(...path.map(([pc, pr]) => Math.abs(pc - c) + Math.abs(pr - r)))
  const spots = []
  for (let r = 0; r < g.level.rows; r++) for (let c = 0; c < g.level.cols; c++) spots.push([near(c, r), c, r])
  spots.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  let n = 0
  for (const [, c, r] of spots) { if (n >= 12) break; if (h.place(g, g.level.towers[n % g.level.towers.length], c, r).ok) n++ }
  h.arm?.(g)
  for (let i = 0; i < 4; i++) h.sendWave(g, true)
})
let bad = 0, seen = 0, frames = 0, pairs = 0, vmax = 0, barks = 0, barkOn = 0
for (let i = 0; i < Number(process.env.N ?? 20); i++) {
  await p.waitForTimeout(1000)
  const f = await p.evaluate(() => {
    const r = window.hedgerow.renderer()
    const t = r.towerRects(), q = r.threatBoxes ?? []
    const meet = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
    const cv = document.getElementById('canvas').getBoundingClientRect()
    const e = document.querySelector('#cath-bark:not([hidden]):not(.leaving)')?.getBoundingClientRect()
    const bark = e && e.width ? { x: e.left - cv.left, y: e.top - cv.top, w: e.width, h: e.height } : null
    const v = window.hedgerow.renderer().rungBoxes()
    let pairs = 0
    for (let a = 0; a < v.length; a++) for (let k = a + 1; k < v.length; k++) {
      const A = v[a], B = v[k], o = Math.max(0, Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x)) * Math.max(0, Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y))
      if (o > 0.2 * Math.min(A.w * A.h, B.w * B.h)) pairs++
    }
    return { pairs, vehicles: v.length, n: q.length, on: q.filter((a) => t.some((b) => meet(a, b))).length, bark: !!bark, barkOn: !!bark && t.some((b) => meet(bark, b)) }
  })
  frames++; seen += f.n; pairs += f.pairs; vmax = Math.max(vmax, f.vehicles); if (f.on) bad++; if (f.bark) barks++; if (f.barkOn) barkOn++
  if (shots && i % 8 === 4) await p.screenshot({ path: `${shots}/l${level}-3d-${size}-t${i}.png` })
}
console.log(JSON.stringify({ level, size, frames, readouts: seen, framesWithReadoutOnTower: bad, framesWithBark: barks, barkOnTower: barkOn, vehicleMax: vmax, vehiclePairsOver20: pairs }))
await b.close()

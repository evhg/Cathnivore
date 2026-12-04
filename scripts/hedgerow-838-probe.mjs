// Plan item 838: the depot and its queue on the 2D field at wave 18 (l27/l34, sandbox, 12 towers by the lane).
// Per frame: the depot boards' boxes against towers, depots, chips and badges; chips/badges against depots and towers;
// any chip or badge whose box leaves the viewport. Usage: preview dist-site on :4180;
//   node scripts/hedgerow-838-probe.mjs [level] [P|D] [shotsDir]
import { chromium } from '@playwright/test'
const [level = '34', size = 'D', shots] = process.argv.slice(2)
const vp = size === 'P' ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 } }
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const c = await b.newContext(vp)
const p = await c.newPage()
const base = process.env.BASE ?? 'http://localhost:4180'
const stars = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [String(i + 1), 3]))
const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
await p.evaluate(([s, t, l]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [l]: true }, seen: {}, tips: t })), [stars, tips, Number(level)])
await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=${level}`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90000 })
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
  g.wave = Math.min(17, g.level.waves.length - 2)
  h.sendWave(g, true)
})
const ov = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
const bad = new Map()
let frames = 0
for (let i = 0; i < Number(process.env.N ?? 24); i++) {
  await p.waitForTimeout(500)
  const f = await p.evaluate(() => {
    const h = window.hedgerow, d = h.field2d()
    const cv = document.getElementById('canvas').getBoundingClientRect()
    const rel = (e) => { const b = e.getBoundingClientRect(); return b.width ? { x: b.left - cv.left, y: b.top - cv.top, w: b.width, h: b.height } : null }
    const boards = [...document.querySelectorAll('.depot-board')].map(rel).filter(Boolean)
    const sheds = [...document.querySelectorAll('.depot')].map(rel).filter(Boolean)
    return { boards, sheds, chips: d?.chips ?? [], badges: d?.badges ?? [], t: d?.towers ?? [], vw: innerWidth, vh: innerHeight, cx: cv.left, cy: cv.top, wave: h.game().wave }
  })
  frames++
  const hit = (k, A, B, m = 2) => { let n = 0; for (const a of A) for (const q of B) if (a !== q && ov(a, q) > m) { n++; if (process.env.V) console.log(k, i, JSON.stringify([a, q].map((z) => [z.x, z.y, z.w, z.h].map(Math.round)))) } if (n) bad.set(k, (bad.get(k) ?? 0) + n) }
  hit('board-tower', f.boards, f.t)
  hit('board-chip', f.boards, f.chips)
  hit('board-badge', f.boards, f.badges)
  hit('chip-shed', f.chips, f.sheds)
  hit('chip-tower', f.chips, f.t)
  hit('chip-chip', f.chips, f.chips)
  for (const q of [...f.chips, ...f.badges]) if (q.x + f.cx < 0 || q.y + f.cy < 0 || q.x + q.w + f.cx > f.vw || q.y + q.h + f.cy > f.vh) bad.set('out', (bad.get('out') ?? 0) + 1)
  if (shots && i % 6 === 3) await p.screenshot({ path: `${shots}/l${level}-${size}-${i}.png` })
  if (process.env.V && i % 6 === 3) console.log(JSON.stringify({ i, wave: f.wave, boards: f.boards.map((q) => [q.x, q.y, q.w, q.h].map(Math.round)), chips: f.chips.map((q) => [q.x, q.y, q.w, q.h].map(Math.round)) }))
}
console.log(`l${level} ${size}: ${frames} frames`, JSON.stringify(Object.fromEntries(bad)))
await b.close()

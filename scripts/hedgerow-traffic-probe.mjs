// Probe (item 890 follow-up): the phone 3D l34 round 18 convoy; lists every .swarm-badge with its class and the
// vehicles' boxes, so a badge sitting on a vehicle can be named. node scripts/hedgerow-traffic-probe.mjs [level] [round]
import { chromium } from 'playwright'
const [level = 34, round = 18] = process.argv.slice(2).map(Number)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const page = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })
const base = process.env.SITE_URL ?? 'http://localhost:4175'
await page.goto(`${base}/hedgerow/?sandbox=1`)
const stars = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [String(i + 1), 3]))
const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
await page.evaluate(([s, t, lv]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [lv]: true }, tips: t })), [stars, tips, level])
await page.goto(`${base}/hedgerow/?sandbox=1&level=${level}`)
await page.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90_000 })
await page.addStyleTag({ content: '#intro { display: none !important; }' })
await page.evaluate((r) => {
  const h = window.hedgerow, g = h.game()
  const path = [...g.level.path, ...(g.level.path2 ?? [])]
  const near = (c, rr) => Math.min(...path.map(([pc, pr]) => Math.abs(pc - c) + Math.abs(pr - rr)))
  const cover = (c, rr) => path.filter(([pc, pr]) => Math.hypot(pc - c, pr - rr) <= 2.2).length
  const spots = []
  for (let rr = 0; rr < g.level.rows; rr++) for (let c = 0; c < g.level.cols; c++) spots.push([near(c, rr), c, rr])
  spots.sort((a, b) => Number(a[0] > 1) - Number(b[0] > 1) || cover(b[1], b[2]) - cover(a[1], a[2]) || a[0] - b[0])
  let n = 0
  for (const [, c, rr] of spots) { if (n >= 8) break; try { if (h.place(g, g.level.towers[n % g.level.towers.length], c, rr).ok) n++ } catch {} }
  h.arm?.(g); g.wave = r - 1; h.sendWave(g, true)
}, round)
for (let i = 0; i < 14; i++) {
  await page.waitForTimeout(2000)
  const f = await page.evaluate(() => {
    const c = document.getElementById('canvas').getBoundingClientRect()
    const veh = window.hedgerow.renderer().rungHulls().map((u) => { const xs = u.pts.map((q) => q[0] + c.left), ys = u.pts.map((q) => q[1] + c.top); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(Math.round) })
    const badges = [...document.querySelectorAll('.swarm-badge')].filter((e) => !e.hidden).map((e) => { const r = e.getBoundingClientRect(); return { cls: e.className, t: e.textContent, r: [r.left, r.top, r.width, r.height].map(Math.round) } })
    return { veh, badges }
  })
  const hit = f.badges.filter((t) => f.veh.some(([x0, y0, x1, y1]) => { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; return cx > t.r[0] && cx < t.r[0] + t.r[2] && cy > t.r[1] && cy < t.r[1] + t.r[3] }))
  console.log(i, JSON.stringify(f.badges), hit.length ? 'HIT ' + JSON.stringify(f.veh.filter(([x0]) => x0 < 80)) : '')
  if (hit.length) await page.screenshot({ path: `${process.env.OUT ?? '.'}/traffic-${level}-${i}.png` })
}
await b.close()

// Plan item 871: measures the busy lane against the item's acceptance. For each of 2D/3D, P/D, l34 r18 and l27 r15:
// the worst pairwise vehicle overlap (share of the smaller box), 'xN' tags/chips/rings over another vehicle's centre,
// TO GO boards meeting a vehicle, and the widest count tag. Usage: dist-site preview on :4175;
// MODES=2d,3d SIZES=P,D CASES=34:18,27:15 SAMPLES=12 OUT=<dir> node scripts/hedgerow-871-overlap.mjs
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const base = process.env.BASE ?? 'http://localhost:4175'
const out = process.env.OUT ?? 'e2e/screenshots/h871o'
mkdirSync(out, { recursive: true })
const modes = (process.env.MODES ?? '2d,3d').split(',')
const sizes = (process.env.SIZES ?? 'P,D').split(',')
const cases = (process.env.CASES ?? '34:18,27:15').split(',').map((s) => s.split(':').map(Number))
const samples = +(process.env.SAMPLES ?? 12)
const SZ = { P: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }, D: { viewport: { width: 1440, height: 900 } } }
const polyArea = (q) => { let s = 0; for (let i = 0; i < q.length; i++) { const [x0, y0] = q[i], [x1, y1] = q[(i + 1) % q.length]; s += x0 * y1 - x1 * y0 } return Math.abs(s) / 2 }
const signed = (q) => { let s = 0; for (let i = 0; i < q.length; i++) { const [x0, y0] = q[i], [x1, y1] = q[(i + 1) % q.length]; s += x0 * y1 - x1 * y0 } return s }
// Sutherland-Hodgman: the part of convex polygon a inside convex polygon b.
const clip = (a, b) => {
  if (a.length < 3 || b.length < 3) return []
  const k = Math.sign(signed(b))
  let outp = a
  for (let i = 0; i < b.length && outp.length; i++) {
    const [ex, ey] = b[i], [fx, fy] = b[(i + 1) % b.length]
    const side = ([x, y]) => k * ((fx - ex) * (y - ey) - (fy - ey) * (x - ex))
    const inp = outp; outp = []
    for (let j = 0; j < inp.length; j++) {
      const P = inp[j], Q = inp[(j + 1) % inp.length], sp = side(P), sq = side(Q)
      if (sp >= 0) outp.push(P)
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); outp.push([P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1])]) }
    }
  }
  return outp
}
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const mode of modes) for (const size of sizes) for (const [level, round] of cases) {
  const p = await (await b.newContext(SZ[size])).newPage()
  p.on('pageerror', (e) => console.log('ERR', e.message))
  const q = mode === '2d' ? '&2d' : ''
  await p.goto(`${base}/hedgerow/?sandbox=1${q}`)
  await p.evaluate((lv) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, 3])), seenBefore: { [lv]: true }, seen: {}, tips: { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true } })), level)
  await p.goto(`${base}/hedgerow/?sandbox=1${q}&level=${level}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90000 })
  await p.addStyleTag({ content: '#intro { display: none !important; }' })
  const w = await p.evaluate((r) => {
    const h = window.hedgerow, g = h.game()
    const path = [...g.level.path, ...(g.level.path2 ?? [])]
    const near = (c, rr) => Math.min(...path.map(([pc, pr]) => Math.abs(pc - c) + Math.abs(pr - rr)))
    const cover = (c, rr) => path.filter(([pc, pr]) => Math.hypot(pc - c, pr - rr) <= 2.2).length
    const spots = []
    for (let rr = 0; rr < g.level.rows; rr++) for (let c = 0; c < g.level.cols; c++) spots.push([near(c, rr), c, rr])
    spots.sort((a, bb) => Number(a[0] > 1) - Number(bb[0] > 1) || cover(bb[1], bb[2]) - cover(a[1], a[2]) || a[0] - bb[0])
    let n = 0
    for (const [, c, rr] of spots) { if (n >= 8) break; try { if (h.place(g, g.level.towers[n % g.level.towers.length], c, rr).ok) n++ } catch {} }
    h.arm?.(g)
    g.wave = r - 1
    h.sendWave(g, true)
    return g.wave
  }, round)
  const worst = { hov: 0, hovN: 0, ov: 0, ovN: 0, tagOn: [], board: [], tagW: 0, n: 0 }
  for (let i = 0; i < samples; i++) {
    await p.waitForTimeout(mode === '2d' ? 700 : 2500)
    await p.evaluate(() => document.querySelector('.intro:not([hidden]) .intro-go')?.click())
    const f = await p.evaluate((mode) => {
      const h = window.hedgerow
      const c = document.getElementById('canvas').getBoundingClientRect()
      const sh = (bs) => (bs ?? []).map((v) => ({ kind: v.kind, x: v.x + c.left, y: v.y + c.top, w: v.w, h: v.h }))
      let veh, hulls = [], tags = []
      if (mode === '2d') {
        const f = h.field2d()
        veh = sh(f?.vehicles)
        tags = [...sh(f?.badges).map((v) => ({ ...v, k: 'badge' })), ...sh(f?.chips).map((v) => ({ ...v, k: 'chip' })), ...sh(f?.gains).map((v) => ({ ...v, k: 'gain' }))]
      } else {
        veh = sh(h.renderer().rungBoxes())
        hulls = h.renderer().rungHulls().map((u) => ({ ...u, pts: u.pts.map(([x, y]) => [x + c.left, y + c.top]) }))
      }
      const labels = h.labels()
      for (const l of labels) if (l.kind === 'badge' && mode === '3d') tags.push({ ...l, k: 'badge' })
      // (LAYOUT=1: each vehicle's lane, true dist and drawn slot, for telling a layout bug from the box measure)
      const lay = h.renderer?.()?.lay
      const units = mode === '3d' && lay ? h.game().enemies.map((e) => ({ colAt: lay.columnOf.get(e.id)?.at?.toFixed(2), id: e.id, kind: e.kind, lane: e.lane ?? 0, dist: +e.dist.toFixed(2), slot: lay.slots.get(e.id)?.dist?.toFixed(2), col: lay.inColumn.get(e.id), hp: e.hp })) : []
      return { units, veh, hulls, tags, boards: labels.filter((l) => l.kind === 'board' || l.kind === 'rep'), badges: labels.filter((l) => l.kind === 'badge'), wave: h.game().wave }
    }, mode)
    const meet = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
    worst.n = Math.max(worst.n, f.veh.length)
    for (let a = 0; a < f.hulls.length; a++) for (let c = a + 1; c < f.hulls.length; c++) {
      const A = f.hulls[a], C = f.hulls[c]
      const r = polyArea(clip(A.pts, C.pts)) / Math.min(polyArea(A.pts), polyArea(C.pts))
      if (r > worst.hov) worst.hov = r
      if (r > 0.2) { worst.hovN++; if (process.env.DETAIL) console.log(`  hull t${i} ${(r * 100).toFixed(0)}% ${A.kind}#${A.id} d${A.depth.toFixed(1)} / ${C.kind}#${C.id} d${C.depth.toFixed(1)}`, JSON.stringify(f.units.filter((u) => u.id === A.id || u.id === C.id))) }
    }
    for (let a = 0; a < f.veh.length; a++) for (let c = a + 1; c < f.veh.length; c++) {
      const A = f.veh[a], C = f.veh[c]
      const r = meet(A, C) / Math.min(A.w * A.h, C.w * C.h)
      if (r > worst.ov) worst.ov = r
      if (r > 0.2 && process.env.SHOTALL && !f.shot) { f.shot = true; await p.screenshot({ path: `${out}/${mode}-l${level}-r${round}-${size}-t${i}.png` }) }
      if (r > 0.2 && process.env.LAYOUT && !f.logged) { f.logged = true; console.log(JSON.stringify(f.units.filter((u) => u.col === undefined).sort((x, y) => x.lane - y.lane || y.dist - x.dist))) }
      if (r > 0.2) { worst.ovN++; if (process.env.DETAIL) console.log(`  t${i} w${f.wave} ${(r * 100).toFixed(0)}% ${A.kind ?? ''} ${[A.x, A.y, A.w, A.h].map(Math.round)} / ${C.kind ?? ''} ${[C.x, C.y, C.w, C.h].map(Math.round)}`) }
    }
    for (const t of f.tags) for (const v of f.veh) {
      const cx = v.x + v.w / 2, cy = v.y + v.h / 2
      if (cx > t.x && cx < t.x + t.w && cy > t.y && cy < t.y + t.h) worst.tagOn.push(`${t.k}@${Math.round(t.x)},${Math.round(t.y)} ${Math.round(t.w)}x${Math.round(t.h)}`)
    }
    for (const bd of f.boards) for (const v of f.veh) if (meet(bd, v) > 2) worst.board.push(`${bd.kind}@${Math.round(bd.x)},${Math.round(bd.y)} v@${Math.round(v.x)},${Math.round(v.y)}`)
    for (const bd of f.badges) worst.tagW = Math.max(worst.tagW, bd.w)
    if (i === Math.floor(samples / 2)) await p.screenshot({ path: `${out}/${mode}-l${level}-r${round}-${size}.png` })
  }
  console.log(`${mode} ${size} l${level} r${round} (wave ${w}): vehicles max ${worst.n}, silhouettes worst ${(worst.hov * 100).toFixed(0)}% pairs>20% ${worst.hovN}, worst overlap ${(worst.ov * 100).toFixed(0)}%, pairs>20% ${worst.ovN}, tags on centres ${worst.tagOn.length} [${[...new Set(worst.tagOn)].slice(0, 4).join('; ')}], boards meeting ${worst.board.length} [${[...new Set(worst.board)].slice(0, 3).join('; ')}], widest badge ${Math.round(worst.tagW)}`)
  await p.context().close()
}
await b.close()

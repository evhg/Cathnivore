// Plan item 822: where the roads meet. On l27/l34 (2D, sandbox, 12 towers by the lane, four rounds sent) log per
// frame: vehicle pairs whose drawn boxes overlap by more than 20% of the smaller, the wave pill / Cath's bark / gate
// plates over a tower's box, and splash rings per cell. Usage: preview dist-site on :4180;
//   [THROTTLE=6] [V=1] node scripts/hedgerow-822-probe.mjs [level] [P|D] [shotsDir]
import { chromium } from '@playwright/test'
const [level = '34', size = 'D', shots] = process.argv.slice(2)
const vp = size === 'P' ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 } }
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const c = await b.newContext(vp)
const p = await c.newPage()
// THROTTLE=6: slow the CPU (low frame rate, large dt steps) as four browsers at once did.
if (process.env.THROTTLE) await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.THROTTLE) })
const base = 'http://localhost:4180'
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
  h.arm?.(g)
  for (let i = 0; i < 4; i++) h.sendWave(g, true)
})
const ov = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
let ringMax = 0, ringSum = 0
let worstV = 0, vBad = 0, rBad = 0, frames = 0
const why = new Map()
for (let i = 0; i < Number(process.env.N ?? 30); i++) {
  await p.waitForTimeout(400)
  const f = await p.evaluate(() => {
    const h = window.hedgerow, d = h.field2d(), r = h.renderer()
    const cv = document.getElementById('canvas').getBoundingClientRect()
    const rel = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return b.width ? { x: b.left - cv.left, y: b.top - cv.top, w: b.width, h: b.height } : null }
    const readouts = []
    for (const [k, s] of [['bark', '#cath-bark:not([hidden])'], ['pill', '.wave-pill:not([hidden]), #wave-pill:not([hidden]), .field-wave:not([hidden])']]) { const q = rel(document.querySelector(s)); if (q) readouts.push({ k, ...q }) }
    for (const q of r.shownQueue?.plates ?? []) readouts.push({ k: 'plate', ...q })
    for (const q of d?.badges ?? []) readouts.push({ k: 'badge', ...q })
    for (const q of d?.chips ?? []) readouts.push({ k: 'chip', ...q })
    const say = typeof d?.say === 'function' ? d.say() : d?.say
    const cells = new Map(); for (const q of d?.rings ?? []) { const k = Math.floor(q.x) + ',' + Math.floor(q.y); cells.set(k, (cells.get(k) ?? 0) + 1) }
    return { ringMax: Math.max(0, ...cells.values()), rings: (d?.rings ?? []).length, v: d?.vehicles ?? [], t: d?.towers ?? [], dep: d?.depots ?? [], say: say ?? null, readouts, wave: h.game().wave }
  })
  frames++
  if (process.env.V && i % 10 === 0) console.log('frame', i, 'wave', f.wave, 'vehicles', f.v.length)
  ringMax = Math.max(ringMax, f.ringMax); ringSum += f.rings
  if (f.say) f.readouts.push({ k: 'say', ...f.say })
  for (let a = 0; a < f.v.length; a++) for (let bb = a + 1; bb < f.v.length; bb++) {
    const A = f.v[a], B = f.v[bb], s = ov(A, B) / Math.min(A.w * A.h, B.w * B.h)
    worstV = Math.max(worstV, s); if (s > 0.2) { vBad++; if (process.env.V) console.log('pair', i, s.toFixed(2), JSON.stringify([A, B].map((q) => [q.x, q.y, q.w, q.h].map(Math.round)))) }
  }
  for (const q of f.readouts) for (const t of [...f.t, ...f.dep]) if (ov(q, t) > 4 && !(q.k === 'badge' && f.dep.includes(t))) { rBad++; why.set(q.k + (f.dep.includes(t) ? '-depot' : ''), (why.get(q.k) ?? 0) + 1) }
  if (shots && i % 10 === 5) await p.screenshot({ path: `${shots}/l${level}-${size}-t${i}.png` })
  if (i === 0) console.log('towers', f.t.length, 'vehicles', f.v.length, 'readouts', JSON.stringify(f.readouts.map((q) => q.k)))
}
console.log(JSON.stringify({ level, size, frames, worstVehicleOverlap: +worstV.toFixed(2), vehiclePairsOver20: vBad, readoutOnTower: rBad, ringsPerCellMax: ringMax, ringsSeen: ringSum, by: Object.fromEntries(why) }))
await b.close()

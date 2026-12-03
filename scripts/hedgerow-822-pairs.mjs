// Plan item 822 (debug): at THROTTLE=6, dump the vehicles behind each overlapping pair on l34 (lane, true and drawn dist).
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const c = await b.newContext({ viewport: { width: 1440, height: 900 } })
const p = await c.newPage()
await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.THROTTLE ?? 6) })
const base = 'http://localhost:4180'
const stars = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [String(i + 1), 3]))
await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
await p.evaluate(([s]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { 34: true }, seen: {}, tips: { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true } })), [stars])
await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=34`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90000 })
await p.addStyleTag({ content: '#intro { display: none !important; }' })
await p.evaluate(() => { const h = window.hedgerow, g = h.game(); h.arm?.(g); for (let i = 0; i < 4; i++) h.sendWave(g, true) })
for (let i = 0; i < Number(process.env.N ?? 60); i++) {
  await p.waitForTimeout(400)
  const out = await p.evaluate(() => {
    const h = window.hedgerow, r = h.renderer(), g = h.game(), d = h.field2d()
    const es = g.enemies.filter((e) => !r.lay.inColumn.has(e.id))
    const ov = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
    const v = d.vehicles, res = []
    for (let a = 0; a < v.length; a++) for (let q = a + 1; q < v.length; q++) {
      const s = ov(v[a], v[q]) / Math.min(v[a].w * v[a].h, v[q].w * v[q].h)
      if (s > 0.2) res.push([s.toFixed(2), ...[es[a], es[q]].map((e) => `${e.id}${e.kind[0]} L${e.lane ?? 0} d${e.dist.toFixed(2)} s${r.lay.slots.get(e.id)?.dist.toFixed(2)}`)].join(' | '))
    }
    return { n: v.length, all: g.enemies.length, res }
  })
  if (out.res.length) { console.log('frame', i, out.n, out.all); for (const l of out.res.slice(0, 8)) console.log('  ', l); if (out.res.length > 3) break }
}
await b.close()

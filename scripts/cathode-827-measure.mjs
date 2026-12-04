// Plan item 827: is the objective's lamp pool the brightest stretch of road in the first street frame? Shoots
// `?play&shot&job` (the first job, frozen) at 844x390 (2x, the phone preset) or D, projects a grid of road spots (1.2 m discs on the ground across
// the street, from 4 m ahead of her to the far end of the market) and the lamp pool's centre, and prints each spot's
// mean luminance in the frame (spots hidden behind a collider are left out); the pool must top the list.
//   PLAYWRIGHT_CHROMIUM_PATH=... node scripts/cathode-827-measure.mjs <outdir> [P|D]
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const base = process.env.CATHODE_URL ?? 'http://localhost:4186/nightshift/'
const out = process.argv[2] ?? '.'
const s = process.argv[3] ?? 'P'
const [w, h, q, dpr, rs] = { P: [844, 390, 'phone', 2, '&rs=0.5'], D: [1440, 900, 'high', 1, ''] }[s]
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: s !== 'D' })
await ctx.addInitScript((q) => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: q })), q)
const p = await ctx.newPage()
await p.goto(`${base}?play&shot&job&class=ghost${rs}`, { timeout: 180_000 })
await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3, null, { timeout: 400_000 })
await p.waitForTimeout(Number(process.env.WAIT ?? 5000))
const spots = await p.evaluate(() => {
  const c = window.cathode
  const cam = c.world.camera
  const V = cam.position.constructor
  const g = (x, z) => c.world.groundHeight(x, z)
  const proj = (x, z, r) => {
    const a = new V(x, g(x, z) + 0.03, z).project(cam)
    const e = new V(x + r, g(x, z) + 0.03, z).project(cam)
    if (a.z > 1 || a.z < -1) return null
    // A spot the camera can't see (behind the low market wall, a stall) isn't road in the frame.
    const to = new V(x, g(x, z) + 0.05, z)
    const d = to.clone().sub(cam.position)
    const len = d.length()
    if (c.rays.cast(cam.position.clone(), d.normalize(), len - 0.2, { thin: false })) return null
    const n = new V(x, g(x, z) + 0.03, z + r).project(cam)
    const f = new V(x, g(x, z) + 0.03, z - r).project(cam)
    const ry = Math.abs(n.y - f.y) * 0.25 * innerHeight
    // A sliver of road at the horizon (under 2 px tall) is not a region anyone reads as lit road.
    if (ry < 2) return null
    return { x: (a.x * 0.5 + 0.5) * innerWidth, y: (-a.y * 0.5 + 0.5) * innerHeight, rx: Math.abs(e.x - a.x) * 0.5 * innerWidth, ry }
  }
  // the focal lamp's pool: firstjob.ts ARRIVAL less (0.4, 0.6)
  const out = [{ id: 'pool', ...proj(-2.4, 48.0, 1.2) }]
  const me = c.player.pos
  for (let z = me.z - 4; z > me.z - 40; z -= 2) for (let x = -5; x <= 4; x += 1.5) {
    const q = proj(x, z, 1.2)
    if (q && q.x > 0 && q.x < innerWidth && q.y > 0 && q.y < innerHeight) out.push({ id: `${x},${Math.round(z)}`, ...q })
  }
  return out
})
await p.screenshot({ path: `${out}/m-${s}.png`, timeout: 300_000 })
writeFileSync(`${out}/m-${s}.json`, JSON.stringify({ dpr, spots }))
await b.close()
console.log(execFileSync('python3', [new URL('./cathode-827-lum.py', import.meta.url).pathname, `${out}/m-${s}.png`, `${out}/m-${s}.json`]).toString())

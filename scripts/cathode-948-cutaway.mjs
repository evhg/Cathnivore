// Plan item 948: stages a takedown with and without the cutaway (`takedown-<ms>-c`: her baked title model, a low
// three-quarter lens) and prints the draw calls and triangles of each, phone (844x390 3x, quality phone) and desktop,
// with her figure's projected height. Needs a dist-site preview: CATHODE_URL (default :4180/nightshift/). OUT saves shots.
import { chromium } from '@playwright/test'
const base = process.env.CATHODE_URL ?? 'http://localhost:4180/nightshift/'
const out = process.env.OUT
const ms = process.env.MS ?? '600'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const cases = [
  { name: 'L', viewport: { width: 844, height: 390 }, dsf: 3, q: '&rs=0.5&quality=phone', touch: true },
  { name: 'D', viewport: { width: 1440, height: 900 }, dsf: 1, q: '', touch: false },
].filter((c) => !process.env.ONLY || process.env.ONLY.split(',').includes(c.name))
for (const C of cases) {
  const ctx = await b.newContext({ viewport: C.viewport, deviceScaleFactor: C.dsf, hasTouch: C.touch, isMobile: C.touch })
  await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full' })))
  const p = await ctx.newPage()
  p.on('pageerror', (e) => console.log('page error:', e.message))
  await p.goto(`${base}?play&shot&class=${process.env.CLS ?? 'ghost'}${C.q}`, { waitUntil: 'domcontentloaded', timeout: 180_000 })
  await p.waitForFunction(() => (window.cathode?.stats.frames ?? 0) > 2 && typeof window.cathode?.stage === 'function', null, { timeout: 400_000 })
  // STAGES (comma list) overrides, e.g. takedown-behindChoke-1000-c for one variant's cutaway.
  for (const st of process.env.STAGES ? process.env.STAGES.split(",") : [`takedown-${ms}`, `takedown-${ms}-c`]) {
    const res = await p.evaluate((s) => window.cathode.stage(s, 40), st)
    let calls = 0, tris = 0
    for (let k = 0; k < 6; k++) {
      const f0 = await p.evaluate(() => window.cathode.stats.frames)
      await p.waitForFunction((f) => window.cathode.stats.frames > f, f0, { timeout: 120_000 })
      const perf = await p.evaluate(() => window.cathode.world.perf)
      calls = Math.max(calls, perf.drawCalls)
      tris = Math.max(tris, perf.triangles)
    }
    // Her figure's height on screen (the baked group's bounds, projected), as a share of the frame.
    const fig = await p.evaluate(() => {
      const w = window.cathode.world
      let g = null
      w.scene.traverse((o) => { if (o.name === 'held-figure' && o.visible) g = o })
      if (!g) return null
      const cam = w.camera
      g.updateMatrixWorld(true)
      let lo = Infinity, hi = -Infinity
      const v = cam.position.clone()
      g.traverse((o) => {
        if (!o.isMesh) return
        const pa = o.geometry.attributes.position
        for (let i = 0; i < pa.count; i += 7) {
          v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld).project(cam)
          lo = Math.min(lo, v.y); hi = Math.max(hi, v.y)
        }
      })
      return { share: (Math.min(hi, 1) - Math.max(lo, -1)) / 2, lo, hi }
    })
    console.log(`${C.name} ${st}: ${res}, ${calls} calls, ${tris} tris, figure ${fig ? `${(fig.share * 100).toFixed(0)}% of the frame (y ${fig.lo.toFixed(2)}..${fig.hi.toFixed(2)})` : '-'}`)
    if (out) await p.screenshot({ path: `${out}/cut-${C.name}-${st}.png`, timeout: 300_000 })
  }
  await ctx.close()
}
await b.close()

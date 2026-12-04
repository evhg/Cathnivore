// Item 843: which meshes project into a region of the upright phone's class pick (CSS px).
import { chromium } from '@playwright/test'
const [x0, x1, y0, y1] = (process.argv[2] ?? '335,365,290,435').split(',').map(Number)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
const p = await ctx.newPage()
await p.goto('http://localhost:4186/nightshift/?play')
await p.waitForFunction(() => document.querySelector('canvas')?.dataset.class, null, { timeout: 90000 }).catch(() => {})
await p.waitForTimeout(15000)
console.log(JSON.stringify(await p.evaluate(([x0, x1, y0, y1]) => {
  const s = window.cathodeFront.scene(); const w = s.world; const cam = w.camera; const out = []
  const r = w.renderer.domElement.getBoundingClientRect()
  const V = w.camera.position.constructor
  w.scene.traverse((o) => {
    if (!o.isMesh) return
    let v = true; for (let q = o; q; q = q.parent) if (!q.visible) v = false
    if (!v) return
    o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox
    let l = 1e9, rr = -1e9, t = 1e9, bo = -1e9
    for (const cx of [bb.min.x, bb.max.x]) for (const cy of [bb.min.y, bb.max.y]) for (const cz of [bb.min.z, bb.max.z]) {
      const p = new V(cx, cy, cz).applyMatrix4(o.matrixWorld).project(cam)
      const X = r.left + (p.x + 1) / 2 * r.width, Y = r.top + (1 - p.y) / 2 * r.height
      l = Math.min(l, X); rr = Math.max(rr, X); t = Math.min(t, Y); bo = Math.max(bo, Y)
    }
    if (rr < x0 || l > x1 || bo < y0 || t > y1) return
    if (rr - l > 2000) return
    const names = []; for (let q = o; q; q = q.parent) if (q.name) names.push(q.name)
    out.push({ n: names.join('<'), box: [l, rr, t, bo].map(Math.round) })
  })
  return out
}, [x0, x1, y0, y1]), null, 1))
await b.close()

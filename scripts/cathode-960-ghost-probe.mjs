// Item 960 line 4 probe: list the instanced figures whose feet-to-head project onto a screen box (CSS px) on the
// first street frame at 844x390, with their mesh names, materials and colours.
import { chromium } from '@playwright/test'
const [x0, y0, x1, y1] = (process.env.BOX ?? '240,180,270,240').split(',').map(Number)
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
const p = await ctx.newPage()
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
await p.goto('http://localhost:4180/nightshift/?play&class=ghost&rs=0.5')
await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3, null, { timeout: 400000 })
await p.waitForTimeout(4000)
const r = await p.evaluate(([x0, y0, x1, y1]) => {
  const w = window.cathode.world, cam = w.camera, V = cam.position.constructor, M = cam.matrixWorld.constructor
  const out = []
  const m = new M(), v = new V()
  w.scene.updateMatrixWorld(true)
  w.scene.traverse((o) => {
    if (!o.isMesh || !o.visible) return
    const n = o.isInstancedMesh ? o.count : 1
    for (let i = 0; i < n; i++) {
      if (o.isInstancedMesh) { o.getMatrixAt(i, m); m.premultiply(o.matrixWorld) } else m.copy(o.matrixWorld)
      v.setFromMatrixPosition(m)
      const d = v.distanceTo(cam.position)
      v.project(cam)
      const sx = (v.x + 1) / 2 * innerWidth, sy = (1 - v.y) / 2 * innerHeight
      if (v.z < 1 && sx > x0 && sx < x1 && sy > y0 - 60 && sy < y1 + 60) {
        const mat = Array.isArray(o.material) ? o.material[0] : o.material
        let col = null; if (o.instanceColor) { const c = o.instanceColor.array; col = [c[i*3], c[i*3+1], c[i*3+2]].map((x) => +x.toFixed(2)) }
        out.push({ name: o.name || o.parent?.name || '?', type: mat.type, transparent: mat.transparent, opacity: mat.opacity, layers: o.layers.mask, inst: i, sx: Math.round(sx), sy: Math.round(sy), d: +d.toFixed(1), col, uuid: o.uuid.slice(0, 6), sc: +m.getMaxScaleOnAxis().toFixed(2) })
      }
    }
  })
  return out
}, [x0, y0, x1, y1])
console.log(JSON.stringify(r, null, 0).replace(/\},\{/g, '},\n{'))
await browser.close()

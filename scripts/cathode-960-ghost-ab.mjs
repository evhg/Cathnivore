// Item 960 line 4: A/B the street people's material terms live (roughness, env, emissive) on the first street frame.
import { chromium } from '@playwright/test'
const out = process.argv[2]
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
const p = await ctx.newPage()
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
await p.goto('http://localhost:4180/nightshift/?play&class=ghost&rs=0.5&shot')
await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3, null, { timeout: 400000 })
await p.waitForTimeout(3000)
const info = await p.evaluate(() => {
  const r = []
  window.cathode.world.scene.traverse((o) => { if (o.name?.startsWith('streetlife') && o.material) r.push([o.name, o.material.type, o.material.roughness, o.material.envMap ? 'env' : '-', o.material.envMapIntensity, JSON.stringify(o.material.defines)]) })
  return r
})
console.log(info.map((x) => x.join(' ')).join('\n'))
const fig = await p.evaluate(() => {
  const w = window.cathode.world, cam = w.camera, V = cam.position.constructor, M = cam.matrixWorld.constructor, m = new M(), v = new V(), out = []
  w.scene.traverse((o) => {
    if (o.name !== 'streetlife' || !o.isInstancedMesh || !o.instanceColor || !o.material.defines?.CATHODE_RIM || o.material.defines.CATHODE_WET !== '0.300') return
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m); m.premultiply(o.matrixWorld); v.setFromMatrixPosition(m); const d = v.distanceTo(cam.position); const y = v.y; v.project(cam)
      const sx = (v.x + 1) / 2 * innerWidth, sy = (1 - v.y) / 2 * innerHeight
      if (v.z < 1 && sx > 200 && sx < 370 && sy > 150 && sy < 300) { const c = o.instanceColor.array; out.push(`${o.uuid.slice(0,4)}#${i} sx ${sx|0} sy ${sy|0} d ${d.toFixed(1)} y ${y.toFixed(2)} col ${[c[i*3], c[i*3+1], c[i*3+2]].map((x) => x.toFixed(2))} sc ${m.getMaxScaleOnAxis().toFixed(2)}`) }
    }
  })
  return out
})
console.log(fig.join('\n'))
const shot = async (tag) => { await p.waitForTimeout(2500); await p.screenshot({ path: `${out}/ab-${tag}.png`, clip: { x: 210, y: 160, width: 150, height: 100 }, timeout: 150000 }) }
await shot('base')
const set = (f) => p.evaluate(f)
const tr = await p.evaluate(() => { const out = []; window.cathode.world.scene.traverse((o) => { const m = o.material; if (o.visible && m && !Array.isArray(m) && (m.transparent || m.blending !== 1)) { out.push(`${o.type} ${o.name} ${m.type} op ${m.opacity} bl ${m.blending}`); o.userData.hid = true; o.visible = false } }); return out })
console.log(tr.join('\n'))
await shot('notrans')
await p.evaluate(() => window.cathode.world.scene.traverse((o) => { if (o.userData.hid) o.visible = true }))
await browser.close()
const each = (fn) => p.evaluate((src) => { const f = eval(src); window.cathode.world.scene.traverse((o) => { if (o.name?.startsWith('streetlife') && o.material) { f(o.material); o.material.needsUpdate = true } }) }, fn)
const restore = "(m) => { m.defines = { ...m.userData.d }; m.fog = true }"
await each(`(m) => { m.userData.d = { ...m.defines }; m.defines.CATHODE_VOL_SCALE = '0.0'; const k = m.customProgramCacheKey; m.customProgramCacheKey = () => k() + 'v0' }`)
await shot('vol0')
await each(`(m) => { m.defines = { ...m.userData.d }; delete m.defines.CATHODE_SHAPE; const k = m.customProgramCacheKey; m.customProgramCacheKey = () => k() + 'ns' }`)
await shot('noshape')
await browser.close()

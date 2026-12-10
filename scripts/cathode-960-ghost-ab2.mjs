// Item 960 line 4: one change per run on the street people (MODE=fogmix|lights|shape0|base), shot at the ghost's crop.
import { chromium } from '@playwright/test'
const out = process.argv[2], mode = process.env.MODE ?? 'base'
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
const p = await ctx.newPage()
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
await p.goto('http://localhost:4180/nightshift/?play&class=ghost&rs=0.5&shot')
await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3, null, { timeout: 400000 })
await p.waitForTimeout(2000)
const info = await p.evaluate((mode) => {
  const out = []
  const ppl = (f) => window.cathode.world.scene.traverse((o) => { if (o.name?.startsWith('streetlife') && o.material) { f(o.material); o.material.needsUpdate = true } })
  const patch = (rep) => ppl((m) => { const ob = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { ob.call(m, sh, r); sh.fragmentShader = rep(sh.fragmentShader) }; const k = m.customProgramCacheKey; m.customProgramCacheKey = () => k() + mode })
  if (mode === 'fogmix') patch((fs) => fs.replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogTint, fogFactor );', '').replace('#include <fog_fragment>', ''))
  if (mode === 'lights') window.cathode.world.scene.traverse((o) => { if (o.isLight) { out.push(`${o.type} ${o.name} i ${o.intensity} d ${o.distance ?? ''} ${o.position.toArray().map((x) => x.toFixed(1))}`); o.intensity = 0 } })
  if (mode === 'emis') patch((fs) => fs.replace('vec3 outgoingLight', 'totalEmissiveRadiance = vec3(0.0);\n vec3 outgoingLight'))
  if (mode === 'indirect') patch((fs) => fs.replace('vec3 outgoingLight', 'reflectedLight.indirectDiffuse = vec3(0.0); reflectedLight.indirectSpecular = vec3(0.0);\n vec3 outgoingLight'))
  if (mode === 'direct') patch((fs) => fs.replace('vec3 outgoingLight', 'reflectedLight.directDiffuse = vec3(0.0); reflectedLight.directSpecular = vec3(0.0);\n vec3 outgoingLight'))
  if (mode === 'rim0') patch((fs) => fs.replace('totalEmissiveRadiance += cRimVol * cRim * CATHODE_RIM;', ''))
  if (mode === 'wrap0') patch((fs) => fs.replace(/totalEmissiveRadiance \+= cRimVol \* 0\.3[^;]*;/, ''))
  if (mode === 'far0') patch((fs) => fs.replace(/totalEmissiveRadiance \+= \( cFarVol[^;]*;/, ''))
  return out
}, mode)
console.log(info.join('\n'))
await p.waitForTimeout(3000)
await p.screenshot({ path: `${out}/ab2-${mode}.png`, clip: { x: 210, y: 160, width: 150, height: 100 }, timeout: 150000 })
await browser.close()

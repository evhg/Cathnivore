// Item 843: hide candidate meshes one at a time and crop the region, to name what stands there.
import { chromium } from '@playwright/test'
const out = process.argv[2]
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
const p = await ctx.newPage()
await p.goto('http://localhost:4186/nightshift/?play')
await p.waitForFunction(() => document.querySelector('canvas')?.dataset.class, null, { timeout: 90000 }).catch(() => {})
await p.waitForTimeout(15000)
const clip = { x: 250, y: 250, width: 140, height: 220 }
await p.screenshot({ path: `${out}/hide-none.png`, clip })
for (const n of ['set-props-ghost', 'set-glow-ghost', 'front-stoop', 'front-set-ghost', 'interior', 'statics', 'cath']) {
  await p.evaluate((n) => { window.__hid = []; window.cathodeFront.scene().world.scene.traverse((o) => { if (o.name === n || (n === 'cath' && /cath|prop-/i.test(o.name))) { if (o.visible) { o.visible = false; window.__hid.push(o) } } }) }, n)
  await p.waitForTimeout(2500)
  await p.screenshot({ path: `${out}/hide-${n}.png`, clip })
  console.log(n, await p.evaluate(() => window.__hid.map((o) => o.name).slice(0, 8)))
  await p.evaluate(() => window.__hid.forEach((o) => (o.visible = true)))
}
await b.close()

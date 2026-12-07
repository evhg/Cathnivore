// Plan item 899 probe: each pair of shops close up at D (the player stood across the pavement, turned to the west wall).
// Usage: a dist-site preview on :4180, then OUT=<dir> TAG=a node scripts/ns-899-close.mjs
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4180'
const out = process.env.OUT ?? 'e2e/screenshots/s899'
const tag = process.env.TAG ?? 'x'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'high' })))
await p.goto(`${base}/nightshift/?play&class=ghost&rs=0.5`)
await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3, null, { timeout: 400000, polling: 1000 })
for (const [name, x, z] of (process.env.ONLY ? [['eggs', -1, 54]] : [['hotel', -1, 64], ['eggs', -1, 54], ['noodle', -1, 45], ['pawn', -1, 35]])) {
  await p.evaluate(([x, z]) => { const pl = window.cathode.player; pl.pos.set(x, 0.15, z); pl.yaw = Math.PI * 0.62; pl.pitch = 0.05 }, [x, z])
  await p.waitForTimeout(6000)
  await p.screenshot({ path: `${out}/close-${tag}-${name}.png`, timeout: 150000 })
  console.log('shot', name)
}
await b.close()

// Plan item 859 probe: try sling targets (TRY='x,y,z,roll;...') on the Ghost's held pick stance; prints the grip point and
// the strap gap for each (needs a temporary __sling/__roll override in frontcath's ghost case, removed after 859) and shoots each.
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4180', out = process.env.OUT ?? '.'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'high' })))
await p.goto(`${base}/nightshift/?play&rs=0.5`)
await p.waitForFunction(() => window.cathodeFront?.scene()?.figurePose()?.kind === 'ghost', null, { timeout: 200000 })
await p.waitForTimeout(20000)
let i = 0
for (const t of (process.env.TRY ?? '0.2,0.02,0.2,-0.9').split(';')) {
  const [x, y, z, roll] = t.split(',').map(Number)
  await p.evaluate(([x, y, z, roll]) => { globalThis.__sling = { x, y, z, isVector3: true }; globalThis.__roll = roll }, [x, y, z, roll])
  await p.waitForTimeout(3000)
  const s = await p.evaluate(() => { const q = window.cathodeFront.scene().figurePose(); return { strap: q.strap } })
  console.log(t, JSON.stringify(s))
  await p.screenshot({ path: `${out}/try-${i++}.png`, clip: { x: 560, y: 150, width: 380, height: 500 } })
}
await b.close()

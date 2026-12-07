// Plan item 899 probe: the opening street in play (the Ghost's arrival) at P (844x390, 2x) and D (1440x900), the
// player's position and yaw, and the largest flat-colour patch in the P frame (the item's 200x200 CSS px bar).
// Usage: npm run build:site && npx vite preview --outDir dist-site --port 4180 & then
//        OUT=<dir> TAG=b node scripts/ns-899-street.mjs   (SIZE=P or D for one)
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const base = process.env.BASE ?? 'http://localhost:4180'
const out = process.env.OUT ?? 'e2e/screenshots/s899'
const tag = process.env.TAG ?? 'x'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const SIZES = { P: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, D: { viewport: { width: 1440, height: 900 } } }
for (const [s, o] of Object.entries(SIZES)) {
  if (process.env.SIZE && process.env.SIZE !== s) continue
  const ctx = await browser.newContext(o)
  const p = await ctx.newPage()
  await p.addInitScript((q) => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: q })), s === 'D' ? 'high' : 'phone')
  await p.goto(`${base}/nightshift/?play&class=ghost&rs=0.5${process.env.Q ?? ''}`)
  await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3, null, { timeout: 400000, polling: 1000 })
  await p.evaluate(() => { window.cathode.input.forced = { reload: true } })
  await p.waitForTimeout(4000)
  const pose = await p.evaluate(() => { const c = window.cathode; const pl = c.player ?? c.state?.player; return pl ? { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z, yaw: pl.yaw, pitch: pl.pitch } : Object.keys(c) })
  console.log(s, 'pose', JSON.stringify(pose))
  await p.screenshot({ path: `${out}/street-${tag}-${s}.png`, timeout: 150000 })
  await ctx.close()
}
await browser.close()

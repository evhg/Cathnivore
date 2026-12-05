// Plan item 842: the market's facades up close: a live frame looking at the west facade (up the street, raised) and at
// the east one across the canal, phone (844x390, phone tier) and desktop.
// Usage: npm run build:site && npx vite preview --outDir dist-site --port 4186 &  then
//   node scripts/cathode-842-shots.mjs <outdir> [tag]   (SIZES=D,L)
import { chromium } from 'playwright'
const out = process.argv[2] ?? 'e2e/screenshots'
const tag = process.argv[3] ?? 'after'
const sizes = (process.env.SIZES ?? 'D,L').split(',')
const VP = { D: { width: 1440, height: 900 }, L: { width: 844, height: 390 } }
const VIEWS_ALL = [
  { name: 'west', at: [-2, 22], look: [-10, 34, 9] },
  { name: 'east', at: [2, -16], look: [16, -30, 10] },
  // slice 2: the kit's lit modules up close (a fly-posted shutter, a fire escape's lamp, balcony bulbs, AC LEDs)
  { name: 'north', at: [-3, 40], look: [-10, 52, 4] },
  { name: 'south', at: [2, -36], look: [-10, -48, 3] },
]
const VIEWS = process.env.VIEWS ? VIEWS_ALL.filter((v) => process.env.VIEWS.split(',').includes(v.name)) : VIEWS_ALL
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const n of sizes) {
  const ctx = await b.newContext({ viewport: VP[n], ...(n === 'L' ? { isMobile: true, hasTouch: true } : {}) })
  await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full' })))
  const p = await ctx.newPage()
  await p.goto(`http://localhost:4186/nightshift/?play&class=gunslinger` + (n === 'L' ? '&quality=phone' : ''))
  await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) > 5, null, { timeout: 240000 })
  for (const v of VIEWS) {
    await p.evaluate((v) => {
      const c = window.cathode
      c.player.pos.set(v.at[0], c.player.pos.y, v.at[1])
      const dx = v.look[0] - v.at[0], dz = v.look[1] - v.at[1]
      c.player.yaw = Math.atan2(-dx, -dz)
      c.player.pitch = Math.atan2(v.look[2] - 1.6, Math.hypot(dx, dz))
    }, v)
    const f0 = await p.evaluate(() => window.cathode.stats.frames)
    await p.waitForFunction((f) => window.cathode.stats.frames > f + 4, f0, { timeout: 240000 })
    await p.screenshot({ path: `${out}/${tag}-${v.name}-${n}.png`, timeout: 240000 })
    console.log(tag, v.name, n)
  }
  await ctx.close()
}
await b.close()

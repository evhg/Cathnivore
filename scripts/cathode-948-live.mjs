// Plan item 948: a live takedown (behind the street's first guard, as e2e-site/cathode-cutaway does) shot during
// its cutaway: OUT=<dir>, D (1440x900) and L (844x390 3x, quality phone, full render scale). Needs a dist-site
// preview: CATHODE_URL (default :4175/nightshift/).
import { chromium } from '@playwright/test'
const base = process.env.CATHODE_URL ?? 'http://localhost:4175/nightshift/'
const out = process.env.OUT ?? '.'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const cases = [
  { name: 'D', viewport: { width: 1440, height: 900 }, dsf: 1, touch: false, quality: 'high' },
  { name: 'L', viewport: { width: 844, height: 390 }, dsf: 3, touch: true, quality: 'phone' },
].filter((c) => !process.env.ONLY || process.env.ONLY.split(',').includes(c.name))
for (const C of cases) {
  const ctx = await b.newContext({ viewport: C.viewport, deviceScaleFactor: C.dsf, hasTouch: C.touch, isMobile: C.touch })
  await ctx.addInitScript((q) => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: q, cutaways: 'on' })), C.quality)
  const p = await ctx.newPage()
  p.on('pageerror', (e) => console.log('page error:', e.message))
  await p.goto(`${base}?play&class=${process.env.CLS ?? 'ghost'}`, { timeout: 180_000 })
  await p.waitForFunction(() => window.cathode?.job && window.cathode.stats.frames >= 3, null, { timeout: 400_000 })
  await p.evaluate(() => {
    const c = window.cathode
    c.job.skipTo(1)
    const g = c.enemies.filter((e) => e.alive).sort((a, b) => a.position.distanceTo(c.player.pos) - b.position.distanceTo(c.player.pos))[0]
    const yaw = g.motion.yaw
    c.player.pos.set(g.position.x - Math.sin(yaw) * 1.3, g.position.y, g.position.z - Math.cos(yaw) * 1.3)
    c.player.yaw = Math.atan2(-Math.sin(yaw), -Math.cos(yaw))
    c.player.pitch = -0.15
  })
  const f0 = await p.evaluate(() => window.cathode.stats.frames)
  await p.waitForFunction((f) => window.cathode.stats.frames >= f + 2, f0, { timeout: 120_000 })
  await p.evaluate(() => (window.cathode.input.forced = { takedown: true }))
  await p.waitForFunction(() => window.cathode.cutaway().active && window.cathode.cutaway().t > 250, null, { timeout: 300_000, polling: 50 })
  const st = await p.evaluate(() => window.cathode.cutaway())
  await p.screenshot({ path: `${out}/live-${C.name}.png`, timeout: 300_000 })
  console.log(C.name, JSON.stringify(st))
  await ctx.close()
}
await b.close()

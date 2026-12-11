// Plan item 948: the finale frame (a boss's fall: the lens on her in her class stance, held 2 s) and the pause
// Settings page with its Cutaways row, shot live (no ?shot: the finale needs the clock running).
// OUT=<dir>, D (1440x900) and L (844x390 3x). Needs a dist-site preview: CATHODE_URL (default :4175/nightshift/).
import { chromium } from '@playwright/test'
const base = process.env.CATHODE_URL ?? 'http://localhost:4175/nightshift/'
const out = process.env.OUT ?? '.'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const cases = [
  { name: 'D', viewport: { width: 1440, height: 900 }, dsf: 1, touch: false, quality: 'high', rs: '' },
  { name: 'L', viewport: { width: 844, height: 390 }, dsf: 3, touch: true, quality: 'phone', rs: '&rs=0.5' },
].filter((c) => !process.env.ONLY || process.env.ONLY.split(',').includes(c.name))
const what = (process.env.WHAT ?? 'finale,settings').split(',')
for (const C of cases) {
  const ctx = await b.newContext({ viewport: C.viewport, deviceScaleFactor: C.dsf, hasTouch: C.touch, isMobile: C.touch })
  await ctx.addInitScript((q) => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: q, cutaways: 'on' })), C.quality)
  const p = await ctx.newPage()
  p.on('pageerror', (e) => console.log('page error:', e.message))
  await p.goto(`${base}?play&class=${process.env.CLS ?? 'ghost'}${C.rs}`, { timeout: 180_000 })
  await p.waitForFunction(() => window.cathode?.job && window.cathode.stats.frames >= 3, null, { timeout: 400_000 })
  await p.evaluate(() => window.cathode.job.skipTo(1))
  await p.waitForFunction(() => window.cathode.enemies.some((e) => e.alive), null, { timeout: 60_000 })
  if (what.includes('finale')) {
    await p.evaluate(() => window.cathode.stageFinale())
    await p.waitForFunction(() => window.cathode.cutaway().active && window.cathode.cutaway().t > 700, null, { timeout: 300_000, polling: 50 })
    const st = await p.evaluate(() => window.cathode.cutaway())
    await p.screenshot({ path: `${out}/finale-${C.name}.png`, timeout: 300_000 })
    console.log(C.name, 'finale', JSON.stringify(st))
    await p.waitForFunction(() => !window.cathode.cutaway().active, null, { timeout: 300_000 })
  }
  if (what.includes('settings')) {
    if (C.touch) await p.locator('.hud-menu-btn, .hud-pause-btn, [aria-label*="ause" i]').first().click({ timeout: 30_000 }).catch(() => p.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }))))
    else await p.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })))
    await p.locator('.hud-pm-item', { hasText: /settings/i }).click({ timeout: 60_000 })
    const row = p.locator('.hud-set', { hasText: /cutaways/i })
    await row.waitFor({ timeout: 60_000 })
    await row.evaluate((e) => e.scrollIntoView({ block: 'center' }))
    await p.waitForTimeout(1500)
    await p.screenshot({ path: `${out}/settings-${C.name}.png`, timeout: 300_000 })
    console.log(C.name, 'settings row', JSON.stringify(await row.boundingBox()), await row.innerText())
  }
  await ctx.close()
}
await b.close()

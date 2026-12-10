// Plan item 953 probe: the Ghost scoped in with the Widowmaker, shot at L (844x390) and D (1440x900).
// SITE_URL (default http://localhost:4190/nightshift/), OUT (default .), TAG (file prefix), REDUCED=1.
import { chromium } from 'playwright'
const base = process.env.SITE_URL ?? 'http://localhost:4190/nightshift/'
const out = process.env.OUT ?? '.'
const tag = process.env.TAG ?? 'scope'
const sizes = (process.env.SIZES ?? 'L,D').split(',')
const V = { L: { viewport: { width: 844, height: 390 }, touch: true }, D: { viewport: { width: 1440, height: 900 } } }
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const k of sizes) {
  const v = V[k]
  const ctx = await browser.newContext({ viewport: v.viewport, deviceScaleFactor: 1, hasTouch: !!v.touch, isMobile: !!v.touch, reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference' })
  await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('pageerror', e.message))
  await page.goto(`${base}?play&class=ghost&rs=0.5`, { waitUntil: 'domcontentloaded', timeout: 180_000 })
  await page.waitForFunction(() => !!window.cathode?.job && (window.cathode?.stats.frames ?? 0) > 2, null, { timeout: 400_000 })
  await page.waitForFunction(() => !String(document.elementsFromPoint(innerWidth / 2, innerHeight / 2)[0]?.className).includes('loading'), null, { timeout: 300_000 })
  console.log(k, 'top', await page.evaluate(() => [...document.elementsFromPoint(innerWidth / 2, innerHeight / 2)].slice(0, 4).map((e) => e.className).join(' | ')))
  const unscoped = await page.evaluate(() => window.cathode.world?.camera?.fov ?? null)
  const perf0 = await page.evaluate(() => ({ calls: window.cathode.world.perf.drawCalls, tris: window.cathode.world.perf.triangles }))
  await page.evaluate(() => { const c = window.cathode; c.arsenal.owned.add('widowmaker'); c.arsenal.equipId('widowmaker'); c.arsenal.holdAim = true })
  await page.waitForFunction(() => window.cathode.arsenal.scopedIn, null, { timeout: 300_000 })
  const f0 = await page.evaluate(() => window.cathode.stats.frames)
  await page.waitForFunction((f) => window.cathode.stats.frames >= f + 3, f0, { timeout: 600_000 })
  if (process.env.HOLD && !v.touch) {
    await page.evaluate(() => setInterval(() => (window.cathode.input.forced = { sprint: true }), 30))
    await page.waitForFunction(() => document.querySelector('.hud-scope')?.dataset.breath === 'held', null, { timeout: 120_000 })
    await page.waitForTimeout(2500)
  }
  await page.waitForTimeout(400)
  const info = await page.evaluate(() => {
    const s = document.querySelector('.hud-scope')
    const lens = document.querySelector('.hud-lens') ?? document.querySelector('.hud-reticle')
    const b = lens?.getBoundingClientRect()
    return { shown: !!s && getComputedStyle(s).display !== 'none' && !s.hidden, lens: b ? Math.round(b.width) : 0, short: Math.min(innerWidth, innerHeight), fov: window.cathode.world?.camera?.fov ?? null, scoped: window.cathode.arsenal.scopedIn, breath: document.querySelector('.hud-scope')?.dataset.breath ?? null, arc: (() => { const a = document.querySelector('.hud-breath'); const cs = a && getComputedStyle(a); return a ? { op: cs.opacity, v: cs.getPropertyValue('--breath'), bg: cs.backgroundImage.slice(0, 120), w: a.getBoundingClientRect().width } : null })() }
  })
  const perf1 = await page.evaluate(() => ({ calls: window.cathode.world.perf.drawCalls, tris: window.cathode.world.perf.triangles }))
  console.log(k, 'perf unscoped', JSON.stringify(perf0), 'scoped', JSON.stringify(perf1))
  console.log(k, JSON.stringify({ unscoped, ...info }))
  await page.screenshot({ path: `${out}/${tag}-${k}.png`, timeout: 300_000 })
  if (process.env.STILL) {
    // A scoped headshot as combat's bus tells it: the beat, then the halftone still the debrief keeps.
    await page.evaluate(() => { const c = window.cathode; c.combat.bus.emit('kill', { t: c.combat.clock, targetUid: 'none', headshot: true, weaponCls: 'sniper', last: false }) })
    await page.waitForFunction(() => window.cathode.visitStills().some((x) => x.caption.includes('glass')), null, { timeout: 120_000 })
    const src = await page.evaluate(() => window.cathode.visitStills().find((x) => x.caption.includes('glass')).src)
    const { writeFileSync } = await import('node:fs')
    writeFileSync(`${out}/${tag}-${k}-still.jpg`, Buffer.from(src.split(',')[1], 'base64'))
  }
  await ctx.close()
}
await browser.close()

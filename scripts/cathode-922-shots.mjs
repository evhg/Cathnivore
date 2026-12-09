// Plan item 922: the NIGHT SHIFT play HUD carrying the case: the objective, Cath's portrait chip with a bark, the
// weapon card (art, name, mag), at D (1440x900 mouse) and L (844x390 touch). Measures the mag under forced fire,
// the objective's size, and every HUD box against the touch controls.
// Usage: npm run build:site && npx vite preview --outDir dist-site --port 4186 &  then  node scripts/cathode-922-shots.mjs [tag]
import { chromium } from 'playwright'
const tag = process.argv[2] ?? 'after'
const out = process.env.OUT ?? 'e2e/screenshots'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
for (const [n, vp, touch] of [['D', { width: 1440, height: 900 }, false], ['L', { width: 844, height: 390 }, true]]) {
  const ctx = await b.newContext({ viewport: vp, ...(touch ? { hasTouch: true, isMobile: true } : {}) })
  await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full' })))
  const p = await ctx.newPage()
  await p.goto('http://localhost:4186/nightshift/?play&class=gunslinger' + (touch ? '&rs=0.75&quality=phone' : ''))
  await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) > 5, null, { timeout: 240000 })
  await p.waitForTimeout(6000)
  await p.screenshot({ path: `${out}/922-${tag}-${n}-pin.png`, timeout: 240000 })
  await p.evaluate(() => { const c = window.cathode; c.arsenal.owned.add('kestrel'); c.arsenal.equipId('kestrel') })
  await p.waitForTimeout(3000)
  const mag0 = await p.evaluate(() => document.querySelector('.hud-mag')?.textContent)
  await p.evaluate(() => { window.cathode.input.forced = { fire: true } })
  await p.waitForTimeout(1500)
  const mag1 = await p.evaluate(() => document.querySelector('.hud-mag')?.textContent)
  await p.evaluate(() => window.cathode.hud.cathSpeak('Stay down.', 'smirk', 60000))
  await p.waitForTimeout(1500)
  const info = await p.evaluate(() => {
    const box = (e) => { const r = e.getBoundingClientRect(); return r.width ? { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) } : null }
    const hit = (a, c) => a && c && !(a.r <= c.l || a.l >= c.r || a.b <= c.t || a.t >= c.b)
    const hud = ['.hud-objective', '.hud-vitals', '.hud-cath', '.hud-arms', '.hud-weapon-art'].map((q) => [q, document.querySelector(q) && box(document.querySelector(q))])
    const ctl = [...document.querySelectorAll('[data-btn], .stick')].map((e) => [e.dataset.btn ?? 'stick', box(e)]).filter((x) => x[1])
    const meets = []
    for (const [q, a] of hud) for (const [c, z] of ctl) if (hit(a, z)) meets.push(q + '/' + c)
    const obj = document.querySelector('.hud-objective-text')
    return { hud: Object.fromEntries(hud), objPx: obj && getComputedStyle(obj).fontSize, objText: obj?.textContent, meets }
  })
  console.log(n, JSON.stringify({ mag0, mag1, ...info }))
  await p.screenshot({ path: `${out}/922-${tag}-${n}.png`, timeout: 240000 })
  await ctx.close()
}
await b.close()

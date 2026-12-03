// Plan item 823: NIGHT SHIFT's first-job lesson note on a phone held sideways (844x390, 2x), in play.
// Usage: preview dist-site on :4180, then node scripts/cathode-823-shots.mjs <outdir> <tag>
import { chromium } from '@playwright/test'
const [out, tag = 'x'] = process.argv.slice(2)
const b = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
})
const c = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const p = await c.newPage()
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
await p.goto('http://localhost:4180/nightshift/?play&class=ghost&rs=0.5')
await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3, null, { timeout: 400000 }).catch(() => {})
await p.evaluate(() => { if (window.cathode) window.cathode.input.forced = { reload: true } })
await p.waitForTimeout(4000)
const m = await p.evaluate(() => {
  const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { box: [b.left, b.top, b.right, b.bottom].map(Math.round), text: e.textContent?.slice(0, 80), on: e.classList.contains('on') } }
  return { teach: r('.hud-teach'), reticle: r('.hud-reticle, .reticle, .hud-cross'), wp: r('.hud-wp') }
})
console.log(JSON.stringify(m))
await p.screenshot({ path: `${out}/${tag}-street-P.png` })
await b.close()

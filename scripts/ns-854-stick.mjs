// Plan item 854 probe: NIGHT SHIFT's street on a phone held sideways (844x390, touch), the stick's words' boxes and
// the shot. OUT dir, TAG name. Needs a dist-site preview (BASE, default :4180).
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4180', out = process.env.OUT ?? '.', tag = process.env.TAG ?? 'a'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
await p.goto(`${base}/nightshift/?play&class=ghost&rs=0.5`)
await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3, null, { timeout: 400000 }).catch(() => console.log('no frames'))
await p.evaluate(() => { if (window.cathode) window.cathode.input.forced = { reload: true } })
await p.waitForTimeout(4000)
console.log(JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('.stick, .stick-label, .stick-tip, .look-hint')].map((e) => {
  const r = e.getBoundingClientRect(); const cs = getComputedStyle(e)
  return [e.className, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height), cs.opacity, cs.color, e.textContent]
}))))
await p.screenshot({ path: `${out}/ns-street-P-${tag}.png` })
await b.close()

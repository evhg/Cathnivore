// Plan item 995: NIGHT SHIFT's street with Cath's first-person hands, at D (1440x900) and a phone held sideways
// (844x390 at 2x, touch, phone quality), as plan-shots' ns-street. Needs a dist-site preview (BASE, default :4180).
// Usage: OUT=dir TAG=b [ONLY=D|L] [WEAPON=n] node scripts/ns-995-street.mjs
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4180', out = process.env.OUT ?? '.', tag = process.env.TAG ?? 'a'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const sizes = { D: [{ viewport: { width: 1440, height: 900 } }, 'high'], L: [{ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, 'phone'] }
for (const [s, [opts, q]] of Object.entries(sizes)) {
  if (process.env.ONLY && !process.env.ONLY.includes(s)) continue
  const p = await b.newPage(opts)
  await p.addInitScript((q) => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: q })), q)
  await p.goto(`${base}/nightshift/?play&class=ghost&rs=0.5${process.env.Q ?? ''}`)
  await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3 && !!document.getElementById('loading')?.hidden, null, { timeout: 400000 }).catch(() => console.log(s, 'no frames'))
  // A first input raises the weapon (item 639 holds it low until then), as plan-shots does.
  await p.evaluate(() => { if (window.cathode) window.cathode.input.forced = { reload: true } })
  await p.waitForTimeout(Number(process.env.WAIT ?? 4000))
  await p.screenshot({ path: `${out}/ns995-${s}-${tag}.png` })
  await p.close()
}
await b.close()

// Plan item 869 line 2: on a phone held sideways, what sits at the HUD's top left (the red diamond) and what draws
// the dark backing behind the vitals. Usage: preview on :4186, node scripts/ns-869-hud.mjs [out.png]
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4186'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage()
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
await p.goto(`${base}/nightshift/?play&class=ghost&rs=0.5`)
await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3, null, { timeout: 400000 })
await p.evaluate(() => { window.cathode.input.forced = { reload: true } })
await p.waitForTimeout(3000)
const out = await p.evaluate(() => {
  const hits = []
  for (const [x, y] of [[20, 20], [12, 12], [100, 20], [150, 60], [220, 90]]) {
    const els = document.elementsFromPoint(x, y).slice(0, 4).map((e) => {
      const cs = getComputedStyle(e), bf = getComputedStyle(e, '::before'), af = getComputedStyle(e, '::after')
      const r = e.getBoundingClientRect()
      return `${e.tagName}.${[...e.classList].join('.')} [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)}x${Math.round(r.height)}] bg=${cs.backgroundImage.slice(0, 80)}|${cs.backgroundColor} before=${bf.content}:${bf.backgroundImage.slice(0, 60)} after=${af.content}:${af.backgroundImage.slice(0, 60)}`
    })
    hits.push(`(${x},${y})\n  ` + els.join('\n  '))
  }
  return hits.join('\n')
})
console.log(out)
if (process.argv[2]) await p.screenshot({ path: process.argv[2] })
await b.close()

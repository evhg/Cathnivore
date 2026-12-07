// Shoots Runnel's solve vignette (Bea's garden at its grown size) at P and D: node scripts/runnel-vignette-shot.mjs <outdir>
import { chromium } from '@playwright/test'
const out = process.argv[2]
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [n, w, h, touch] of [['P', 390, 844, true], ['P360', 360, 780, true], ['D', 1440, 900, false]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch })).newPage()
  await p.goto('http://localhost:4175/runnel/?nohelp&shotsolve')
  await p.locator('[data-last]').waitFor(); await p.waitForTimeout(800)
  await p.locator('[data-last]').click()
  await p.waitForSelector('.bea-garden[data-vignette]', { timeout: 8000 }); await p.waitForTimeout(600)
  console.log(n, await p.evaluate(() => { const g = document.querySelector('.bea-garden'); const r = g.getBoundingClientRect(); return `${g.style.getPropertyValue('--vignette')} ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}` }))
  await p.screenshot({ path: `${out}/vignette-${n}.png` })
  await p.context().close()
}
await b.close()

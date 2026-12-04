// Plan item 832: the upright phone title's case lines ('THE JOB' and its lines) against what is behind them:
// shoots 390x844 and measures each line's text colour against the darkest/lightest backdrop pixels under its box.
//   node scripts/cathode-832-jobhint.mjs <port> <out-prefix>
import { chromium } from '@playwright/test'
const [port = '4175', out = '/tmp/ns832'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[390, 844], [375, 667]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  const p = await c.newPage()
  await p.goto(`http://localhost:${port}/nightshift/?shot`)
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })) })
  await p.goto(`http://localhost:${port}/nightshift/`)
  await p.waitForSelector('.menu-hint', { timeout: 60000 })
  await p.waitForTimeout(4000)
  await p.screenshot({ path: `${out}-${w}.png` })
  const hint = await p.evaluate(() => {
    const e = document.querySelector('.menu-hint'); const r = e.getBoundingClientRect(); const cs = getComputedStyle(e)
    return { box: [r.left, r.top, r.right, r.bottom].map(Math.round), color: cs.color, kicker: e.dataset.kicker, text: e.textContent }
  })
  console.log(w, JSON.stringify(hint))
  await c.close()
}
await b.close()

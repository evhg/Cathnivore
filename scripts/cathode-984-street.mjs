// Plan item 984 line 5: why plan-shots' ns-street-D shows the case board: the loading view's state once the street
// reports frames, every 10 s for 2 minutes.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'high' })))
await p.goto(`${base}/nightshift/?play&class=ghost`)
await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3, null, { timeout: 400000 }).catch(() => console.log('no frames'))
for (let i = 0; i < 12; i++) {
  console.log(i * 10, JSON.stringify(await p.evaluate(() => {
    const ld = document.querySelector('.ld-set')?.closest('[class*=load], section, div')
    const root = document.querySelector('.ld-ready')?.parentElement
    return { frames: window.cathode?.stats?.frames, rootHidden: root ? root.hidden : null, rootClass: root?.className, ready: !!document.querySelector('.ld-ready:not([hidden])') }
  })))
  if (i === 1) await p.keyboard.press('Shift')
  await p.waitForTimeout(10000)
}
await b.close()

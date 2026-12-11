// Plan item 990: shoot NIGHT SHIFT's class pick (the kit-up) at P and D, as plan-shots' ns-play does, plus a 2x phone shot.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const out = process.argv[2] ?? '.'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [s, o] of Object.entries({ P: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, D: { viewport: { width: 1440, height: 900 } } })) {
  if (process.env.SIZE && process.env.SIZE !== s) continue
  const p = await b.newPage(o)
  await p.addInitScript((q) => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: q })), s === 'D' ? 'high' : 'phone')
  await p.goto(`${base}/nightshift/?play`)
  await p.waitForFunction(() => document.querySelector('canvas')?.dataset.class, null, { timeout: 90000 }).catch(() => {})
  await p.waitForTimeout(15000)
  await p.waitForFunction(() => !document.querySelector('[data-speaking]'), null, { timeout: 30000 }).catch(() => {})
  await p.screenshot({ path: `${out}/ns-play-${s}.png`, timeout: 150000 })
  await p.close()
}
await b.close()

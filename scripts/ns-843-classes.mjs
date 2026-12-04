// Item 843: the upright pick's drum, crate and propped gun for each class, cropped (argv: out dir, tag).
import { chromium } from '@playwright/test'
const [out, tag = 'a'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
const p = await ctx.newPage()
await p.goto('http://localhost:4186/nightshift/?play')
await p.waitForFunction(() => document.querySelector('canvas')?.dataset.class, null, { timeout: 90000 }).catch(() => {})
await p.waitForTimeout(15000)
await p.screenshot({ path: `${out}/${tag}-full-ghost.png` })
for (const c of ['GHOST', 'BUTCHER', 'GUNSLINGER', 'WIREWITCH', 'FIXER']) {
  if (c !== 'GHOST') { await p.locator('.cp-dot').nth(['GHOST', 'BUTCHER', 'GUNSLINGER', 'WIREWITCH', 'FIXER'].indexOf(c)).tap(); await p.waitForTimeout(9000) }
  await p.screenshot({ path: `${out}/${tag}-${c}.png`, clip: { x: 200, y: 250, width: 190, height: 260 } })
}
await b.close()

// Item 960 line 4: the first street frame at a landscape phone (2x) or D (SIZE=D, rs=0.5), shot at 4, 8 and 12 s.
import { chromium } from '@playwright/test'
const out = process.argv[2], tag = process.argv[3] ?? 'a'
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const D = process.env.SIZE === 'D'
const ctx = await browser.newContext(D ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
const p = await ctx.newPage()
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
await p.goto('http://localhost:4180/nightshift/?play&class=ghost&rs=0.5')
await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3, null, { timeout: 400000 })
await p.evaluate(() => { window.cathode.input.forced = { reload: true } })
for (const t of [4000, 8000, 14000]) { await p.waitForTimeout(t === 4000 ? 4000 : t - 4000 > 0 ? 4000 : 0); await p.screenshot({ path: `${out}/street-${tag}-${t}.png`, timeout: 150000 }) }
await browser.close()

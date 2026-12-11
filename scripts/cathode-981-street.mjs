// Plan item 981: the market street as a phone plays it (844x390 sideways, phone quality, rs=0.5 like plan-shots P),
// after one input, plus the lower half's luma p90/p10. Usage: npx vite games/cathode --port 4190 (or a dist-site
// preview with BASE=http://localhost:PORT/nightshift), then node scripts/cathode-981-street.mjs <out.png> [extra-qs]
import { chromium } from '@playwright/test'
const [out, qs = ''] = process.argv.slice(2)
const base = process.env.BASE ?? 'http://127.0.0.1:4190'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
// D=1 shoots a desktop (1440x900, high) instead.
const ctx = await b.newContext(process.env.D ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: +(process.env.DSF ?? 2) })
const p = await ctx.newPage()
p.on('pageerror', (e) => console.log('ERR', e.message))
await p.addInitScript((q) => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: q })), process.env.Q ?? (process.env.D ? 'high' : 'phone'))
await p.goto(`${base}/?play&class=ghost${process.env.RS ? `&rs=${process.env.RS}` : ""}${qs}`)
await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3 && !!document.getElementById('loading')?.hidden, null, { timeout: 400000 })
await p.evaluate(() => { window.cathode.input.forced = { reload: true } })
await p.waitForTimeout(4000)
await p.screenshot({ path: out })
await b.close()

// Plan item 319: the phone title's poster frame (390x844 at 2x), cropped to her face. Usage: node scripts/cathode-319-titleP.mjs '<query>' <out.png> (a dist-site preview on :4186)
import { chromium } from '@playwright/test'
const [q, out] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'high' })))
const p = await ctx.newPage()
await p.goto('http://localhost:4186/nightshift/' + q)
await p.waitForFunction(() => (window.cathodeFront?.scene?.()?.stats?.frames ?? 0) > 4, null, { timeout: 400_000 })
let side = 1
const stir = setInterval(() => void p.mouse.move(195 + (side = -side) * 8, 422).catch(() => {}), 1500)
await p.waitForTimeout(6000)
await p.addStyleTag({ content: '.screen, #menu-hint, .dossier, .front-bars, .front-grain, .front-fallback, #loading, .boot { visibility: hidden !important; }' })
await p.waitForTimeout(2500)
clearInterval(stir)
const f = await p.evaluate(() => window.cathodeFront.scene().faceBox())
const pad = 30
await p.screenshot({ path: out, clip: { x: f.left - pad, y: f.top - pad, width: f.right - f.left + 2 * pad, height: f.bottom - f.top + 2 * pad } })
await b.close()

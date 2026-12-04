import { chromium } from '@playwright/test'
const out = process.argv[2]
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
const p = await ctx.newPage()
await p.goto('http://localhost:4186/nightshift/?play')
await p.waitForFunction(() => document.querySelector('canvas')?.dataset.class, null, { timeout: 90000 }).catch(() => {})
await p.waitForTimeout(15000)
await p.waitForFunction(() => !document.querySelector('[data-speaking]'), null, { timeout: 30000 }).catch(() => {})
await p.screenshot({ path: out })
await b.close()

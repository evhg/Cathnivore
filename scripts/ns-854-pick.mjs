// Plan item 854 probe: NIGHT SHIFT's class pick at 1440x900 on 'high' (as plan-shots shoots it), after her quote.
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4180', out = process.env.OUT ?? '.'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'high' })))
await p.goto(`${base}/nightshift/?play`)
await p.waitForFunction(() => document.querySelector('canvas')?.dataset.class, null, { timeout: 90000 }).catch(() => {})
await p.waitForTimeout(15000)
await p.waitForFunction(() => !document.querySelector('[data-speaking]'), null, { timeout: 30000 }).catch(() => {})
await p.screenshot({ path: `${out}/ns-play-D.png` })
await b.close()

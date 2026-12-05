// Item 848: pairwise silhouette IoU of the five classes as the pick dresses them (scene().classSilhouettes()).
import { chromium } from '@playwright/test'
const base = process.env.CATHODE_URL ?? 'http://localhost:4186/nightshift/'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } })
await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full' })))
const p = await ctx.newPage()
await p.goto(`${base}?front=classpick&shot&t=8&quality=${process.env.Q ?? 'high'}&class=ghost`, { timeout: 180_000 })
await p.waitForFunction(() => window.cathodeFront?.ready, null, { timeout: 400_000 })
const r = await p.evaluate(() => window.cathodeFront.scene().classSilhouettes())
for (const [k, v] of Object.entries(r).sort((a, c) => c[1] - a[1])) console.log(k.padEnd(22), v.toFixed(3))
await b.close()

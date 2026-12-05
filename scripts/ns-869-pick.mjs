// Plan item 869 line 5: at D the class pick's gun print vs the 'Starts with' box above it, and the chosen row's
// tick. Usage: preview on :4186, then node scripts/ns-869-pick.mjs [out.png]  (VW/VH set the viewport)
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4186'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const p = await (await b.newContext({ viewport: { width: Number(process.env.VW ?? 1440), height: Number(process.env.VH ?? 900) } })).newPage()
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
await p.goto(`${base}/nightshift/?play`)
await p.waitForFunction(() => document.querySelector('canvas')?.dataset.class, null, { timeout: 90000 }).catch(() => {})
await p.waitForTimeout(3000)
const m = await p.evaluate(() => {
  const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] }
  return { attrs: r('.cp-sheet .cp-attrs'), art: r('.cp-sheet .cp-weapon-art'), weapon: r('.cp-sheet .cp-weapon'), sheet: r('.cp-sheet'), hold: r('.cp-sheet .cp-hold'), label: r('.cp-sheet .cp-label') }
})
console.log(JSON.stringify(m))
if (process.argv[2]) await p.screenshot({ path: process.argv[2] })
await b.close()

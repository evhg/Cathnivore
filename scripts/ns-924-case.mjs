// Plan item 924 line 5: at D the class pick's weapon case vs the class list: their boxes, and the element under the
// list's gun icons. Usage: BASE=http://localhost:4175 node scripts/ns-924-case.mjs
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4175'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'high' })))
await p.goto(`${base}/nightshift/?play`)
await p.waitForSelector('.cp-list', { timeout: 90000 }); await p.waitForTimeout(4000)
console.log(JSON.stringify(await p.evaluate(() => {
  const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] }
  const at = (x, y) => document.elementsFromPoint(x, y).slice(0, 5).map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}`)
  return { list: box(document.querySelector('.cp-list')), cases: [...document.querySelectorAll('.cp-case, .cp-weapon-art')].map((e) => [e.className, box(e)]), at400_500: at(400, 500), at420_600: at(420, 600) }
})))
if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/pick-D.png` })
await b.close()

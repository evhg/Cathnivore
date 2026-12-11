// Plan item 990 probe: the phone pick with the skill trees opened (item 709's 'What they do'), measured and shot.
import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
await p.goto(`${process.env.BASE ?? 'http://localhost:4180'}/nightshift/?play`)
await p.waitForFunction(() => document.querySelector('canvas')?.dataset.class, null, { timeout: 90000 }).catch(() => {})
await p.waitForTimeout(12000)
if (!process.env.FOLDED) await p.evaluate(() => document.querySelector('.cp-trees-more')?.click())
await p.waitForTimeout(800)
console.log(JSON.stringify(await p.evaluate(() => {
  const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom)] }
  return { sheet: r('.cp-sheet'), trees: r('.cp-trees'), hold: r('.cp-hold'), themes: [...document.querySelectorAll('.cp-tree-theme')].map((e) => Math.round(e.getBoundingClientRect().bottom)), scroll: document.querySelector('.cp-sheet').scrollHeight - document.querySelector('.cp-sheet').clientHeight }
})))
await p.screenshot({ path: process.argv[2] })
await b.close()

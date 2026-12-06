// Plan item 901 line 4 probe: the Hedgerow level map at 1440x900 (and 390x844) with levels 1-30 won, as plan-shots
// takes it; prints Cath's pin and the level 30-31 stops. node scripts/hedgerow-901-menu.mjs <out-prefix>
import { chromium } from '@playwright/test'
const out = process.argv[2]
const base = process.env.SITE_URL ?? 'http://localhost:4186'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const stars = {}; for (let i = 1; i <= 30; i++) stars[i] = 3
for (const [s, w, h] of [['D', 1440, 900], ['P', 390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.goto(`${base}/hedgerow/?2d`)
  await p.evaluate((st) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: st, seenBefore: { 21: true, 27: true }, tips: { all: true } })), stars)
  await p.goto(`${base}/hedgerow/`); await p.waitForTimeout(2500)
  console.log(s, JSON.stringify(await p.evaluate(() => {
    const r = (e) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(Math.round) }
    const pin = [...document.querySelectorAll('#screen-select [class*=cath], #screen-select [class*=pin], #screen-select [class*=you]')].filter((e) => e.checkVisibility?.()).map((e) => `${e.className}:${r(e)}`)
    const stops = [...document.querySelectorAll('#screen-select .stop')].filter((e) => /\b(30|31|32)\b/.test(e.textContent) && e.checkVisibility?.()).map((e) => `${e.className}|${e.textContent.trim().slice(0, 20)}:${r(e)}`)
    return { pin, stops }
  })))
  await p.screenshot({ path: `${out}-${s}.png` })
  await p.close()
}
await b.close()

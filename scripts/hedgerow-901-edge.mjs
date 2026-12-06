// Plan item 901 line 5 probe: Hedgerow 2D on a phone (390x844, touch) mid-round at a level; lists every visible
// element whose box starts within 14 px of the canvas's left or right edge. node scripts/hedgerow-901-edge.mjs <out.png> [level] [waitMs]
import { chromium } from '@playwright/test'
const out = process.argv[2]; const level = +(process.argv[3] ?? 34); const wait = +(process.argv[4] ?? 6000)
const base = process.env.SITE_URL ?? 'http://localhost:4186'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const stars = {}; for (let i = 1; i < level; i++) stars[i] = 3
const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
await p.goto(`${base}/hedgerow/?2d&sandbox=1`)
await p.evaluate((s) => localStorage.setItem('hedgerow:v1', s), JSON.stringify({ version: 3, stars, seenBefore: { [level]: true }, seen: {}, tips: { all: true } }))
await p.goto(`${base}/hedgerow/?2d&sandbox=1&level=${level}`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
await p.waitForTimeout(3000)
await p.evaluate(() => window.hedgerow.sendWave(window.hedgerow.game()))
await p.waitForTimeout(wait)
for (const t of ['Got it', 'Got it']) await p.getByText(t, { exact: true }).first().click({ timeout: 1500 }).catch(() => {})
await p.waitForTimeout(800)
console.log(JSON.stringify(await p.evaluate(() => {
  const c = document.querySelector('#canvas').getBoundingClientRect()
  return [...document.querySelectorAll('#stage *')].filter((e) => { const q = e.getBoundingClientRect(); return q.width > 8 && q.width < 120 && q.height > 8 && getComputedStyle(e).visibility !== 'hidden' && e.checkVisibility?.() && (q.left < c.left + 14 || q.right > c.right - 14) && q.top > c.top && q.bottom < c.bottom }).map((e) => { const q = e.getBoundingClientRect(); return `${e.className || e.tagName}|${(e.textContent || '').trim().slice(0, 12)}|${[q.left, q.top, q.right, q.bottom].map(Math.round)}` })
})))
await p.screenshot({ path: out })
await b.close()

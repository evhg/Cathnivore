// Plan item 874: the act map as plan-shots shoots it (30 levels won), P and D. OUT=dir TAG=name N=levels won.
import { chromium } from '@playwright/test'
const out = process.env.OUT ?? 'e2e/screenshots'
const tag = process.env.TAG ?? 'x'
const n = Number(process.env.N ?? 30)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const stars = {}; for (let i = 1; i <= n; i++) stars[i] = 3
for (const [s, o] of [['P', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }], ['D', { viewport: { width: 1440, height: 900 } }]]) {
  const p = await b.newPage(o)
  await p.goto('http://localhost:4180/hedgerow/')
  await p.evaluate((st) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: st, seenBefore: { 21: true, 27: true } })), stars)
  await p.goto('http://localhost:4180/hedgerow/'); await p.waitForTimeout(2500)
  await p.screenshot({ path: `${out}/menu-${s}-${tag}.png` })
  console.log(s, JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('.level')].filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight }).map((e) => e.dataset.level + (e.classList.contains('locked') ? 'L' : '') + ':' + e.dataset.landmark))))
  await p.close()
}
await b.close()

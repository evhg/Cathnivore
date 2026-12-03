// Plan item 807: the act map's medallions at D 2x (light or dark), plus each act-2 stop's state, box and landmark.
// Usage: a dist-site preview on :4180, then node scripts/hedgerow-807-shots.mjs <out-prefix> [dark]
import { chromium } from '@playwright/test'
const out = process.argv[2]
const dark = process.argv[3] === 'dark'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light' })
await p.goto('http://localhost:4175/hedgerow/')
const stars = {}; for (let i = 1; i <= 13; i++) stars[String(i)] = i % 4 === 0 ? 2 : 3
await p.evaluate((s) => { const sb = {}; for (const k of Object.keys(s)) sb[k] = true; localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: sb, seen: {}, tips: {}, bank: {} })); localStorage.setItem('hedgerow:fog:v1', '2') }, stars)
await p.reload(); await p.waitForTimeout(2000)
await p.screenshot({ path: `${out}-crop.png`, clip: { x: 30, y: 280, width: 1080, height: 580 } })
const m = await p.evaluate(() => [...document.querySelectorAll('li.act[data-act="2"] button.node')].map((b) => { const n = b.querySelector('.level-num'); const r = n.getBoundingClientRect(); return [b.dataset.level, b.dataset.state, Math.round(r.width), b.dataset.landmark] }))
console.log(JSON.stringify(m))
await b.close()

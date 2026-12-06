// Plan item 901 lines 2/5 probe: Hedgerow 2D mid-round, prints each depot's box, its board and the gate plates.
// node scripts/hedgerow-901-depot.mjs <out.png> [w h level]
import { chromium } from '@playwright/test'
const out = process.argv[2]; const vw = +(process.argv[3]??1440), vh = +(process.argv[4]??900); const level = +(process.argv[5]??27)
const base = process.env.SITE_URL ?? 'http://localhost:4186'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const seed = (l) => { const stars = {}; for (let i = 1; i < l; i++) stars[i] = 3; return JSON.stringify({ version: 3, stars, seenBefore: { [l]: true }, seen: {}, tips: { all: true } }) }
const p = await b.newPage({ viewport: { width: vw, height: vh } })
await p.goto(`${base}/hedgerow/?2d&sandbox=1`)
await p.evaluate((s) => localStorage.setItem('hedgerow:v1', s), seed(level))
await p.goto(`${base}/hedgerow/?2d&sandbox=1&level=${level}`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
await p.waitForTimeout(3000)
await p.evaluate(() => window.hedgerow.sendWave(window.hedgerow.game()))
await p.waitForTimeout(2500)
console.log(JSON.stringify(await p.evaluate(() => {
  const r = (e) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(Math.round) }
  return [...document.querySelectorAll('.depot')].map((d) => ({ depot: d.dataset.depot, dock: d.dataset.dock, small: d.hasAttribute('data-small'), box: r(d), board: r(d.querySelector('.depot-board')), text: d.querySelector('.depot-board').textContent, svg: r(d.querySelector('svg')) })).concat([...document.querySelectorAll('.gate-plate, .depot-chip, [class*=edge-chip]')].filter((e) => !e.hidden).map((e) => ({ cls: e.className, box: r(e), text: e.textContent })))
})))
await p.screenshot({ path: out })
await b.close()

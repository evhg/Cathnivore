import { createRequire } from "node:module"; const require = createRequire(import.meta.url)
// Plan item 837: the phone menu's stop names against their coins (390x844, 30 levels starred, act 4 next).
//   node scripts/hedgerow-837-menu.mjs [out.png]   (BASE, default :4186)
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4186'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
const stars = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [String(i + 1), 3]))
const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
await p.goto(`${base}/hedgerow/?2d`)
await p.evaluate(([st, t]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: st, seenBefore: { 21: true, 27: true }, tips: t })), [stars, tips])
await p.goto(`${base}/hedgerow/`)
await p.waitForTimeout(2500)
if (process.env.INSP) console.log(await p.evaluate(require("fs").readFileSync(process.env.INSP, "utf8")))
const rows = await p.evaluate(() => [...document.querySelectorAll('#screen-select li.act .trail .node')].filter((n) => n.getBoundingClientRect().bottom > 0 && n.getBoundingClientRect().top < 844).map((n) => {
  const r = (e) => { const b = e?.getBoundingClientRect(); return b ? [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] : null }
  const coin = r(n.querySelector('.level-num')), name = r(n.querySelector('.level-name'))
  const dy = coin && name ? Math.round((name[1] + name[3]) / 2 - (coin[1] + coin[3]) / 2) : null
  const gap = coin && name ? Math.max(name[0] - coin[2], coin[0] - name[2]) : null
  return { lv: n.dataset.level, coin, name, dy, gap, side: n.closest('.stop')?.className }
}))
for (const r of rows) console.log(JSON.stringify(r))
if (process.argv[2]) await p.screenshot({ path: process.argv[2] })
await b.close()

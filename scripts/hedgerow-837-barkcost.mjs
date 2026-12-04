// Plan item 837: how long Cath's line takes to place (testBark x40) at l27/l34, phone and desktop, 2D sandbox.
//   npm run build:site && npx vite preview --outDir dist-site --port 4175 &  then  node scripts/hedgerow-837-barkcost.mjs
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const tips = Object.fromEntries('ambush boss-move bridge build down early hero knock neighbours neighbours-intro pie pie-ready pop post-uncovered rally rally-intro send showdown spec upgrade x5'.split(' ').map((k) => [k, true]))
for (const [n, w, h, touch] of [['P', 390, 844, true], ['D', 1440, 900, false]]) for (const lv of [27, 34]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch })
  const p = await ctx.newPage()
  await p.goto('http://localhost:4175/hedgerow/?sandbox=1&2d')
  await p.evaluate(([l, t]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [String(i + 1), 3])), seenBefore: { [l]: true }, seen: {}, tips: t })), [lv, tips])
  await p.goto(`http://localhost:4175/hedgerow/?sandbox=1&2d&level=${lv}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
  await p.evaluate(() => { window.hedgerow.sendWave(window.hedgerow.game()); document.getElementById('intro').hidden = true })
  await p.waitForTimeout(800)
  const ms = await p.evaluate(() => { document.getElementById('bubble').hidden = true; const t = performance.now(); for (let i = 0; i < 40; i++) window.hedgerow.testBark('leak'); return (performance.now() - t) / 40 })
  console.log(n, lv, ms.toFixed(2), 'ms per placement')
  await ctx.close()
}
await b.close()

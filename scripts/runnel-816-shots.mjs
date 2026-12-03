// Plan item 816: Runnel's dry channels. Unsolved (and a board-centre zoom) and solved, P and D, light and dark.
// Usage: npm run build:site && npx vite preview --outDir dist-site --port 4186 &  then node scripts/runnel-816-shots.mjs <outdir>
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
const out = process.argv[2]; mkdirSync(out, { recursive: true })
const base = 'http://localhost:4186/runnel/'
const b = await chromium.launch()
for (const [n, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]])
  for (const scheme of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: vp, colorScheme: scheme, reducedMotion: 'reduce' })
    const p = await ctx.newPage()
    await p.goto(base + '?nohelp&sky=noon,clear'); await p.waitForTimeout(1200)
    await p.screenshot({ path: `${out}/unsolved-${n}-${scheme}.png` })
    const bb = await p.locator('#board').boundingBox()
    await p.screenshot({ path: `${out}/zoom-${n}-${scheme}.png`, clip: { x: bb.x + bb.width * 0.25, y: bb.y + bb.height * 0.25, width: bb.width * 0.5, height: bb.height * 0.5 } })
    await p.evaluate(() => window.runnelTest?.nearlySolve())
    await p.locator('#board [data-last]').click().catch(() => {})
    await p.waitForTimeout(2000)
    await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()))
    await p.waitForTimeout(400)
    await p.screenshot({ path: `${out}/solved-${n}-${scheme}.png` })
    await ctx.close()
  }
await b.close()

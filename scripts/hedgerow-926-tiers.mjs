// Plan item 926: the same towers at tier 1 and tier 3 on the 2D field, shot at P and D (sandbox: tiers set directly).
// Usage: SITE_URL=http://localhost:4175 OUT=<dir> node scripts/hedgerow-926-tiers.mjs
import { chromium } from '@playwright/test'
const base = process.env.SITE_URL ?? 'http://localhost:4175'
const out = process.env.OUT ?? 'e2e/screenshots/s926'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [s, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]]) for (const tier of [1, 3]) {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: 2 })
  await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
  await p.evaluate(() => { const stars = Object.fromEntries(Array.from({ length: 26 }, (_, i) => [String(i + 1), 3])); localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { 27: true }, seen: {}, tips: { all: true } })) })
  await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=27`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60_000 }); await p.waitForTimeout(1200)
  await p.evaluate((tier) => {
    const hg = window.hedgerow, g = hg.game(), L = g.level
    const kinds = L.towers.slice(0, 6)
    let k = 0
    for (let r = 0; r < L.rows && k < kinds.length; r++) for (let c = 0; c < L.cols && k < kinds.length; c++) if (hg.place(g, kinds[k], c, r).ok) k++
    for (const t of g.towers) t.tier = tier
  }, tier)
  await p.waitForTimeout(800)
  await p.screenshot({ path: `${out}/tier${tier}-${s}.png` })
  await p.close()
}
await b.close()

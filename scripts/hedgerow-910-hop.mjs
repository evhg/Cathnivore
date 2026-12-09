// Plan item 910: Cath's cleared-wave hop on the 2D field, shot at rest and at the top of a hop, at P and D.
// Usage: SITE_URL=http://localhost:4175 OUT=<dir> node scripts/hedgerow-910-hop.mjs
import { chromium } from '@playwright/test'
const base = process.env.SITE_URL ?? 'http://localhost:4175'
const out = process.env.OUT ?? 'e2e/screenshots/s910'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [s, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]]) {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: 2, hasTouch: s === 'P', isMobile: s === 'P' })
  await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
  await p.evaluate(() => {
    const stars = Object.fromEntries(Array.from({ length: 26 }, (_, i) => [String(i + 1), 3]))
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { 27: true }, seen: {}, tips: { all: true } }))
  })
  await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=27`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60_000 }); await p.waitForTimeout(1500)
  const box = await p.evaluate(() => window.hedgerow.cathBox())
  const clip = { x: Math.max(0, box.x - 60), y: Math.max(0, box.y - 70), width: box.w + 120, height: box.h + 110 }
  await p.screenshot({ path: `${out}/rest-${s}.png`, clip })
  await p.evaluate(() => window.hedgerow.game().events.push({ type: 'cleared', wave: 1, reward: 0 }))
  await p.waitForFunction(() => (window.hedgerow.heroHop() ?? 0) > 0.8, null, { timeout: 5000, polling: 'raf' })
  await p.screenshot({ path: `${out}/hop-${s}.png`, clip })
  await p.close()
}
await b.close()

// Plan item 974: each vehicle kind's drawn length (its vehicleBox, CSS px) on an upright phone, levels 27 and 34 (2D).
// Usage: npx vite preview --outDir dist-site --port 4180 &  node scripts/hedgerow-974-len.mjs van truck convoy bus bulldozer
import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
const base='http://localhost:4180'
await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
await p.evaluate(() => { const s = {}; for (let i = 1; i <= 100; i++) s[i] = true; localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: {}, seenBefore: s, tips: { all: true } })) })
for (const lv of [27, 34]) {
  await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=${lv}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
  const kinds = process.argv.slice(2)
  const out = {}
  for (const k of kinds) {
    await p.evaluate((k) => { const g = window.hedgerow.game(); g.enemies.length = 0; window.hedgerow.spawn(k, 3.5) }, k)
    await p.waitForTimeout(500)
    out[k] = await p.evaluate(() => { const v = window.hedgerow.renderer().vehicleBoxes; return v.map((r) => Math.round(Math.max(r.w, r.h))) })
  }
  console.log('l' + lv, JSON.stringify(out))
}
await b.close()

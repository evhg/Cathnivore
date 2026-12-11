import { chromium } from 'playwright'
const out = process.argv[2]
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [tag, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]]) {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: 1 })
  const base = 'http://localhost:4180'
  await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
  await p.evaluate(() => { const s = {}; for (let i = 1; i <= 100; i++) s[i] = true; localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: {}, seenBefore: s, tips: { all: true } })) })
  await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=34`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
  await p.evaluate(() => { const g = window.hedgerow.game(); g.enemies.length = 0; ['hatchback','van','bulldozer','lorry','truck','bus'].forEach((k, i) => window.hedgerow.spawn(k, 2 + i * 1.3)) })
  await p.waitForTimeout(600)
  await p.screenshot({ path: `${out}-${tag}.png` })
  await p.close()
}
await b.close()

// Plan item 817: the shop at the start of levels 27 and 34 (2D D light/dark, 3D D light, 2D P light), plus the shelf
// alone at D. Usage: npm run build:site && npx vite preview --outDir dist-site --port 4186 &
//        node scripts/hedgerow-817-shots.mjs <outdir>
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const base = process.env.BASE ?? 'http://localhost:4186'
const out = process.argv[2] ?? 'e2e/screenshots/h817'
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined })
const runs = [
  ['D', 'light', '2d', { viewport: { width: 1440, height: 900 } }],
  ['D', 'dark', '2d', { viewport: { width: 1440, height: 900 } }],
  ['D', 'light', '3d', { viewport: { width: 1440, height: 900 } }],
  ['P', 'light', '2d', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }],
]
for (const lv of [27, 34])
  for (const [s, scheme, mode, opts] of runs) {
    const p = await b.newPage({ ...opts, colorScheme: scheme })
    await p.goto(`${base}/hedgerow/?2d`)
    await p.evaluate((l) => {
      const stars = {}
      for (let i = 1; i < l; i++) stars[i] = 3
      localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { [l]: true }, tips: { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true } }))
    }, lv)
    await p.goto(`${base}/hedgerow/?sandbox=1&${mode === '2d' ? '2d&' : ''}level=${lv}`)
    await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
    // a real purse (the sandbox's is unlimited): enough for the cheaper half of the shelf
    await p.evaluate(() => { const g = window.hedgerow.game(); g.marks = 450; window.hedgerow.refresh?.() })
    await p.waitForTimeout(mode === '3d' ? 6000 : 2500)
    await p.screenshot({ path: `${out}/l${lv}-${mode}-${s}-${scheme}.png`, timeout: 60000 })
    if (s === 'D' && mode === '2d') await p.locator('.tray').first().screenshot({ path: `${out}/l${lv}-shelf-${scheme}.png` })
    await p.close()
  }
await b.close()

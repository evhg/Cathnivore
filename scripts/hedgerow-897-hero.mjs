// Plan item 897 probe: the 2D Cath's drawn size (window.hedgerow.heroPx(), CSS px) and the field's cell at P (390x844,
// touch) and D (1440x900), levels 27 and 34. node scripts/hedgerow-897-hero.mjs <out-prefix>
import { chromium } from '@playwright/test'
const out = process.argv[2]
const base = process.env.SITE_URL ?? 'http://localhost:4186'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const level of [27, 34]) for (const [s, opts] of [['P', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }], ['D', { viewport: { width: 1440, height: 900 } }]]) {
  const stars = {}; for (let i = 1; i < level; i++) stars[i] = 3
  const p = await b.newPage(opts)
  await p.goto(`${base}/hedgerow/?2d&sandbox=1`)
  await p.evaluate((st) => localStorage.setItem('hedgerow:v1', st), JSON.stringify({ version: 3, stars, seenBefore: { [level]: true }, seen: {}, tips: { all: true } }))
  await p.goto(`${base}/hedgerow/?2d&sandbox=1&level=${level}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
  await p.waitForTimeout(3000)
  console.log(level, s, JSON.stringify(await p.evaluate(() => ({ hero: window.hedgerow.heroPx(), canvas: document.querySelector('#canvas').getBoundingClientRect().width, cols: window.hedgerow.game().level.cols ?? null }))))
  await p.screenshot({ path: `${out}-l${level}-${s}.png` })
  await p.close()
}
await b.close()

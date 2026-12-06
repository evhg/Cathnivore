// Plan item 897 probe: tap Cath on the 2D field (levels 27, 34) at P and D and shoot her reach ring 300 ms later.
// node scripts/hedgerow-897-ring.mjs <out-prefix>   (SITE_URL, default http://localhost:4186)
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
  await p.waitForTimeout(2500)
  const box = await p.evaluate(() => window.hedgerow.cathBox())
  await p.mouse.click(box.x + box.w / 2, box.y + box.h * 0.45)
  await p.waitForTimeout(300)
  console.log(level, s, JSON.stringify({ box, reach: await p.evaluate(() => window.hedgerow.heroReach()) }))
  await p.screenshot({ path: `${out}-l${level}-${s}.png` })
  await p.close()
}
await b.close()

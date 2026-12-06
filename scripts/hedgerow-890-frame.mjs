// Plan item 890 probe: Hedgerow 3D on a phone, levels 27 and 34: the lane's projected box against the canvas and
// the HUD, every depot's on-screen share, shot at P (and D). OUT=dir, TAG=name, PORT=4175, LEVELS=27,34, SIZES=P,D.
import { chromium } from 'playwright'
const port = process.env.PORT ?? '4175', out = process.env.OUT ?? '.', tag = process.env.TAG ?? 'shot'
const levels = (process.env.LEVELS ?? '27,34').split(',').map(Number)
const sizes = { P: { width: 390, height: 844 }, D: { width: 1440, height: 900 }, S: { width: 360, height: 780 } }
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const sz of (process.env.SIZES ?? 'P,D').split(',')) for (const level of levels) {
  const page = await browser.newPage({ viewport: sizes[sz], deviceScaleFactor: 1 })
  await page.goto(`http://localhost:${port}/hedgerow/?sandbox=1`)
  await page.evaluate((l) => {
    const stars = {}
    for (let i = 1; i < l; i++) stars[String(i)] = 3
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { [String(l)]: true }, seen: {}, tips: { all: true } }))
  }, level)
  await page.goto(`http://localhost:${port}/hedgerow/?sandbox=1&level=${level}`)
  await page.waitForFunction(() => !!window.hedgerow3d?.cath, null, { timeout: 120000 })
  await page.waitForTimeout(6000)
  const info = await page.evaluate(() => window.hedgerow.frame3d?.() ?? null)
  console.log(sz, level, JSON.stringify(info))
  await page.screenshot({ path: `${out}/${tag}-l${level}-${sz}.png` })
  await page.close()
}
await browser.close()

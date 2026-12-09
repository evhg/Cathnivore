// Plan item 925 probe: open the phone region close-up and measure it. OUT=dir, URL=preview base, TAG=name
import { chromium } from 'playwright'
const OUT = process.env.OUT ?? 'e2e/screenshots'
const URL = process.env.URL ?? 'http://localhost:4173/'
const TAG = process.env.TAG ?? 'now'
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const [name, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]]) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: name === 'P', isMobile: name === 'P', reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference' })
  const page = await ctx.newPage()
  await page.goto(URL)
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game .map .tile-edges').waitFor()
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${OUT}/${TAG}-${name}-board.png` })
  if (name === 'D') { await ctx.close(); continue }
  const target = process.env.REGION ?? await page.evaluate(() => {
    const hexes = [...document.querySelectorAll('.region-hex')]
    hexes.sort((a, b) => Number(b.dataset.enemyPieces) - Number(a.dataset.enemyPieces))
    return hexes[0].dataset.region
  })
  const t0 = Date.now()
  await page.locator(`.region-hex[data-region="${target}"] polygon`).first().click({ force: true })
  await page.locator('.region-closeup').waitFor()
  await page.waitForTimeout(400)
  const m = await page.evaluate(() => {
    const q = (s) => [...document.querySelectorAll(s)].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] })
    return { sheet: q('.region-closeup'), hex: q('.region-closeup-hex'), pieces: q('.region-closeup-piece'), list: q('.region-closeup-pieces svg'), squeeze: q('.region-closeup-squeeze'), hand: q('.hand, .phone-hand, [data-hand]').slice(0, 2), actions: q('.region-closeup-action') }
  })
  console.log(TAG, target, Date.now() - t0, 'ms', JSON.stringify(m))
  await page.screenshot({ path: `${OUT}/${TAG}-${name}-focus.png` })
  await ctx.close()
}
await browser.close()

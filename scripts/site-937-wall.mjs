// Plan item 937 probe: the portfolio's work wall (the hero's four game prints) at P and D; measures each print's
// caption (pitch size, cue) and shoots. Needs a dist-site preview (SITE_URL, default :4180). OUT=<dir>.
import { chromium } from 'playwright'
const base = (process.env.SITE_URL ?? 'http://localhost:4180').replace(/\/$/, '')
const OUT = process.env.OUT ?? '.'
const tag = process.env.TAG ?? 'shot'
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const [vp, w, h] of [['P', 390, 844], ['D', 1440, 900]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  await page.goto(base + '/')
  await page.waitForTimeout(2500)
  const m = await page.evaluate(() =>
    [...document.querySelectorAll('.show-card')].map((c) => {
      const r = c.getBoundingClientRect()
      const pitch = c.querySelector('.show-pitch')
      return { game: c.getAttribute('data-game'), box: [r.x, r.y, r.width, r.height].map(Math.round), pitch: pitch?.textContent, px: pitch && getComputedStyle(pitch).fontSize, pitchY: pitch && Math.round(pitch.getBoundingClientRect().bottom), cue: c.querySelector('.show-cue')?.textContent }
    }),
  )
  console.log(vp, JSON.stringify(m))
  await page.screenshot({ path: `${OUT}/${tag}-${vp}.png` })
  if (vp === 'D') {
    await page.hover('.show-card.show-c')
    await page.waitForTimeout(600)
    await page.screenshot({ path: `${OUT}/${tag}-${vp}-hover.png` })
  }
  await page.close()
}
await browser.close()

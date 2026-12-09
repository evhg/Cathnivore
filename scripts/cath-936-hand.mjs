// Plan item 936 probe: a Quick Game's first turn at P and D (seed 7); shoots the table and measures the hand's cards:
// cost/gain glyph and number sizes, effect lines. Needs a preview of dist/ on :4173. OUT=<dir>, TAG=<prefix>.
import { chromium } from 'playwright'
const OUT = process.env.OUT ?? '.'
const TAG = process.env.TAG ?? 'shot'
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const [vp, w, h] of [['P', 390, 844], ['D', 1440, 900]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  await page.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], playedAny: true })))
  await page.goto('http://localhost:4173/cathnivore/?seed=7')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.waitForTimeout(6000)
  for (let i = 0; i < 4; i++) {
    const skip = page.getByRole('button', { name: /^(Skip|Continue|Got it|Start round|Begin)/ })
    if (await skip.count()) await skip.first().click().catch(() => {})
    await page.waitForTimeout(800)
  }
  const m = await page.evaluate(() =>
    [...document.querySelectorAll('.actions button, .action-group button, [data-tutorial] button')].slice(0, 14).map((b) => {
      const r = b.getBoundingClientRect()
      const chip = b.querySelector('.action-cost')
      const eff = b.querySelector('.action-effect')
      return { label: b.getAttribute('aria-label') ?? b.textContent?.trim().slice(0, 40), box: [r.x, r.y, r.width, r.height].map(Math.round), chip: chip && [chip.textContent, getComputedStyle(chip).fontSize, [...chip.querySelectorAll('svg')].map((s) => Math.round(s.getBoundingClientRect().width)).join('/')], effect: eff && [eff.textContent, getComputedStyle(eff).fontSize] }
    }),
  )
  console.log(vp, JSON.stringify(m, null, 0))
  if (process.env.SELL) { await page.evaluate(() => document.querySelector('.action-sell')?.scrollIntoView({ inline: 'start', block: 'nearest' })); await page.waitForTimeout(600) }
  await page.screenshot({ path: `${OUT}/${TAG}-${vp}.png` })
  await page.close()
}
await browser.close()

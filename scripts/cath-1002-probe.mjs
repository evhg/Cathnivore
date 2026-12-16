// Plan item 1002 probe: a fresh Quick Game at 390x844 (and 1440x900), shot after the deal settles, with the
// board's threat marks and Pell's chip measured. Usage: node scripts/cath-1002-probe.mjs <out-prefix>
import { chromium } from 'playwright'
const out = process.argv[2] ?? 'probe'
const url = process.env.SITE_URL ?? 'http://localhost:4173'
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const [tag, vp, extra] of [['P', { width: 390, height: 844 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['D', { width: 1440, height: 900 }, {}]]) {
  const page = await browser.newPage({ viewport: vp, ...extra })
  await page.goto(`${url}/?e2eHandFan=1`)
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game').waitFor()
  await page.waitForTimeout(2500)
  await page.screenshot({ path: `${out}-${tag}.png` })
  const m = await page.evaluate(() => {
    const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }
    return {
      board: box(document.querySelector('.map-wrap')),
      chip: box(document.querySelector('.papers-placard')),
      edges: [...document.querySelectorAll('.threat-edge')].map((e) => [e.getAttribute('data-threat'), e.closest('[data-region]')?.getAttribute('data-region'), box(e)]),
      stamps: [...document.querySelectorAll('.plan-stamp')].map((e) => [e.getAttribute('data-slot'), e.getAttribute('data-region'), box(e)]),
      slots: [...document.querySelectorAll('.papers-placard-slot')].map((e) => [e.getAttribute('data-slot'), box(e)]),
    }
  })
  console.log(tag, JSON.stringify(m))
  await page.close()
}
await browser.close()
// Tap a stamp: the plan sheet opens at its move.
{
  const page = await (await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})).newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  await page.goto(`${url}/?e2eHandFan=1`)
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.plan-stamp').first().waitFor()
  await page.waitForTimeout(2000)
  await page.locator('.plan-stamp').first().tap()
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${out}-tap.png` })
  console.log('open', await page.locator('.plan-strip[data-open]').count(), await page.locator('.plan-strip-active').getAttribute('class').catch(() => null), await page.evaluate(() => document.activeElement?.closest('.plan-strip-item')?.getAttribute('data-slot')))
  await page.context().browser().close()
}

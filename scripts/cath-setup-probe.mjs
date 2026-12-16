// Plan item 1003 probe: the Quick Game setup at 390x844 and 1440x900, shot and measured.
// Usage: node scripts/cath-setup-probe.mjs <out-prefix>
import { chromium } from 'playwright'
const out = process.argv[2] ?? 'setup'
const url = process.env.SITE_URL ?? 'http://localhost:4173'
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const [tag, vp, extra] of [['P', { width: 390, height: 844 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['D', { width: 1440, height: 900 }, {}]]) {
  const page = await browser.newPage({ viewport: vp, ...extra })
  await page.goto(`${url}/`)
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).waitFor()
  await page.waitForTimeout(900)
  await page.screenshot({ path: `${out}-${tag}.png` })
  await page.screenshot({ path: `${out}-${tag}-full.png`, fullPage: true })
  console.log(tag, await page.evaluate(() => ({ scroll: document.scrollingElement.scrollHeight, h: innerHeight })))
  await page.close()
}
await browser.close()
// The phone's steps 2 and 3 (the rail's dots), each shot and measured.
{
  const b = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
  const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  await page.goto(`${url}/`)
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).waitFor()
  for (const n of [2, 3]) {
    await page.locator('.setup-dot').nth(n - 1).click()
    await page.waitForTimeout(900)
    await page.screenshot({ path: `${out}-P${n}.png` })
    console.log(`P${n}`, await page.evaluate(() => {
      const box = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }
      return { preview: box('.setup-board-stage .opening-preview svg, .setup-board-stage .opening-preview'), stage: box('.setup-board-stage'), start: box('.setup-start, [data-setup-start]'), scroll: document.scrollingElement.scrollHeight }
    }))
  }
  await b.close()
}

// Plan item 900 probe: a Quick Game (seed 7) at D (1440x900) and P (390x844, touch) on its first turn; prints every
// Hollowell piece's drawn box (outlet, buyout, doubt) beside the players' stalls, and shoots the board.
// Usage: node scripts/cath-900-outlets.mjs <outDir>. Needs a preview on :4173.
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
const out = process.argv[2] ?? 'scratch900'
fs.mkdirSync(out, { recursive: true })
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const [tag, opts] of [['D', { viewport: { width: 1440, height: 900 } }], ['P', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }]]) {
  const page = await browser.newPage(opts)
  await page.goto('http://localhost:4173/')
  await page.getByText('Quick Game').click()
  await page.locator('input[inputmode="numeric"]').waitFor({ state: 'attached' })
  const adv = page.getByRole('button', { name: 'Advanced' })
  if (await adv.isVisible()) await adv.click()
  await page.locator('input[inputmode="numeric"]').fill('7')
  await page.getByRole('button', { name: 'Start' }).click()
  await page.waitForTimeout(3500)
  const m = await page.evaluate(() => {
    const r = (e) => { const q = e.getBoundingClientRect(); return [Math.round(q.width), Math.round(q.height)] }
    const pick = (sel) => [...document.querySelectorAll(`.map-wrap ${sel}`)].filter((e) => e.getBoundingClientRect().width > 0).map(r)
    return { outlet: pick('.enemy-outlet'), buyout: pick('.enemy-buyout'), doubt: pick('.enemy-doubt'), stall: pick('.stall-piece') }
  })
  console.log(tag, JSON.stringify(m))
  await page.screenshot({ path: path.join(out, `board-${tag}.png`) })
  await page.close()
}
await browser.close()

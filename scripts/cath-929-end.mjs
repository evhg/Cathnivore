// Plan item 929 probe: shoots the closing night for a forced win and loss at P (390x844) and D (1440x900).
// Needs a preview on :4173 (npm run build && npx vite preview --port 4173). OUT=dir, ROUND=n (default 6).
import { chromium } from 'playwright'
const out = process.env.OUT ?? 'e2e/screenshots'
const round = process.env.ROUND ?? '4'
const browser = await chromium.launch()
for (const [tag, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]]) {
  for (const end of ['win', 'loss']) {
    const page = await browser.newPage({ viewport: vp })
    await page.goto(`http://localhost:4173/?e2eAutoplay=1&e2eAutoplayUntil=${round}&e2eEnd=${end}`)
    await page.getByText('Quick Game').click()
    await page.getByRole('button', { name: 'Start' }).click()
    await page.locator('.end-screen').waitFor({ timeout: 60_000 })
    const t0 = Date.now()
    await page.waitForTimeout(Number(process.env.WAIT ?? 3500))
    await page.screenshot({ path: `${out}/end-${end}-${tag}.png` })
    const info = await page.evaluate(() => {
      const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)] }
      return { cath: r('.end-screen-cath'), scene: r('.end-stall') ?? r('.end-screen-hero'), board: r('.end-stall-board'), tally: r('.end-tally'), scroll: document.documentElement.scrollHeight }
    })
    console.log(tag, end, Date.now() - t0, JSON.stringify(info))
    await page.close()
  }
}
await browser.close()

// Plan item 936 probe (region cards' effect line): a Quick Game's first turn at W x H, seed S (needs dist/ on :4173);
// holds (focuses) each card with an .action-pick line and shoots it, printing its lines and any overflow.
// node scripts/cath-936-pick.mjs <out.png> [w h seed]
import { chromium } from 'playwright'
const [out, w = 1440, h = 900, seed = '13'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: +w, height: +h }, colorScheme: process.env.DARK ? 'dark' : 'light' })
await p.goto('http://localhost:4173/cathnivore/?e2eHandFan=1')
await p.getByText('Quick Game').click()
await p.locator('input[inputmode="numeric"]').waitFor({ state: 'attached' })
const adv = p.getByRole('button', { name: 'Advanced' })
if ((await adv.isVisible()) && (await adv.getAttribute('aria-expanded')) !== 'true') await adv.click()
await p.locator('input[inputmode="numeric"]').fill(String(seed))
await p.getByRole('button', { name: 'Start' }).click()
await p.locator('.game').waitFor(); await p.mouse.move(2, 2); await p.waitForTimeout(1500)
const cards = p.locator('.table-hand > .action-item:has(.action-pick)')
const n = await cards.count()
for (let k = 0; k < n; k++) {
  const c = cards.nth(k)
  await p.keyboard.press('Shift'); await c.locator('button').first().focus(); await p.waitForTimeout(1200)
  console.log(JSON.stringify(await c.evaluate((c) => {
    const f = c.querySelector(':scope > button:first-child')
    const pick = c.querySelector('.action-pick')
    return { lines: [...f.querySelectorAll('.action-label > *')].filter((e) => e.getClientRects().length && getComputedStyle(e).display !== 'none').map((e) => `${e.textContent.trim()} (${Math.round(e.getBoundingClientRect().height)} px tall)`), pickFs: getComputedStyle(pick).fontSize, over: f.scrollHeight - f.clientHeight }
  })))
  await p.screenshot({ path: out.replace('.png', `-held${k}.png`), clip: { x: 300, y: 480, width: +w - 300, height: +h - 480 } })
}
await b.close()

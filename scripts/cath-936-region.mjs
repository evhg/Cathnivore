// Plan item 936 probe (lane B, region cards): the desktop hand at W x H, seed S (needs dist/ on :4173); prints each
// card's lines and shoots the hand. node scripts/cath-936-region.mjs <out.png> [w h seed]
import { chromium } from 'playwright'
const [out, w = 1440, h = 900, seed = '13'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: +w, height: +h } })
await p.goto('http://localhost:4173/cathnivore/?e2eHandFan=1')
await p.getByText('Quick Game').click()
await p.locator('input[inputmode="numeric"]').waitFor({ state: 'attached' })
const adv = p.getByRole('button', { name: 'Advanced' })
if ((await adv.isVisible()) && (await adv.getAttribute('aria-expanded')) !== 'true') await adv.click()
await p.locator('input[inputmode="numeric"]').fill(String(seed))
await p.getByRole('button', { name: 'Start' }).click()
await p.locator('.game').waitFor(); await p.mouse.move(2, 2); await p.waitForTimeout(1500)
const r = await p.evaluate(() => {
  const h = document.querySelector('.table-hand') ?? document.querySelector('.actions')
  const box = h.getBoundingClientRect()
  return { box: [box.left, box.top, box.right, box.bottom].map(Math.round), cards: [...h.querySelectorAll('.action-item > button')].map((c) => ({ w: Math.round(c.getBoundingClientRect().width), lines: [...c.querySelectorAll('.action-label > *')].map((e) => `${e.className}:${e.textContent.trim().slice(0, 40)}:${getComputedStyle(e).fontSize}`) })) }
})
console.log(JSON.stringify(r, null, 1))
await p.screenshot({ path: out, clip: { x: Math.max(0, r.box[0] - 10), y: Math.max(0, r.box[1] - 40), width: Math.min(+w, r.box[2] - r.box[0] + 20), height: Math.min(+h - Math.max(0, r.box[1] - 40), r.box[3] - r.box[1] + 50) } })
await b.close()

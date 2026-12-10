// Plan item 972: the desktop Setup at 1440x900 and 1280x800 (and the phone's step 2 for reference), with the map
// cards', mode cards' and pin tin's boxes.   node scripts/cath-972-shots.mjs http://localhost:4191 <out-dir> <tag>
import { chromium } from '@playwright/test'
const [base, out, tag] = [process.argv[2], process.argv[3], process.argv[4]]
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [n, w, h, touch] of [['D', 1440, 900, false], ['D2', 1280, 800, false], ['P', 390, 844, true]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch })
  const p = await ctx.newPage()
  await p.goto(base + '/')
  await p.getByText('Quick Game').click()
  await p.getByRole('heading', { name: 'Quick Game' }).waitFor()
  if (n === 'P') { await p.locator('.setup-dot').nth(1).click(); await p.waitForTimeout(800) }
  await p.waitForTimeout(700)
  const m = await p.evaluate(() => {
    const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)] }
    return { maps: [...document.querySelectorAll('.layout-tile')].map(r), modes: [...document.querySelectorAll('[data-place-card]')].map(r), tin: [...document.querySelectorAll('.pin-tin')].map(r), scroll: document.scrollingElement.scrollHeight - innerHeight }
  })
  console.log(n, JSON.stringify(m))
  await p.screenshot({ path: `${out}/${tag}-${n}.png` })
  if (n !== 'P') await p.screenshot({ path: `${out}/${tag}-${n}-left.png`, clip: { x: 60, y: 140, width: 1000, height: h - 140 } })
  await ctx.close()
}
await b.close()

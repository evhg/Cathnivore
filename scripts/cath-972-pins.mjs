// Plan item 972 slice 2: Cath's pins explain themselves on hover/focus. Shoots 1440x900 (focus on the festival pin) and
// 1280x800 (hover on the glut pin).   node scripts/cath-972-pins.mjs http://localhost:4191 <out-dir> <tag>
import { chromium } from '@playwright/test'
const [base, out, tag] = [process.argv[2], process.argv[3], process.argv[4]]
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [n, w, h] of [['D', 1440, 900], ['D2', 1280, 800]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage()
  await p.goto(base + '/')
  await p.getByText('Quick Game').click()
  await p.getByRole('heading', { name: 'Quick Game' }).waitFor()
  await p.waitForTimeout(700)
  const pins = p.locator('.setup-table .pin-tin li')
  if (n === 'D') await pins.nth(0).focus(); else await pins.nth(2).hover()
  await p.waitForTimeout(300)
  const m = await p.evaluate(() => {
    const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)] }
    const col = document.querySelector('.setup-table .pin-tin').closest('.setup-step')
    return { tin: r(document.querySelector('.setup-table .pin-tin')), col: r(col), detail: r(document.querySelector('.setup-table .pin-detail')), text: document.querySelector('.setup-table .pin-detail').textContent }
  })
  console.log(n, JSON.stringify(m))
  await p.screenshot({ path: `${out}/${tag}-${n}.png`, clip: { x: w / 2 - 100, y: 380, width: 500, height: h - 380 } })
}
await b.close()

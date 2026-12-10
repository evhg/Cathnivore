// Plan item 960 line 5 probe: on a tall upright phone (390x844, table-first) play a Graft and catch the producer's
// reply bubble 1.5 s later; measures it against the board's hexes and the speaker's bust. OUT=<dir>, DARK=1.
import { chromium } from 'playwright'
const OUT = process.env.OUT ?? '.'
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const [w, h] of [[390, 844], [430, 932], [360, 780]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: true, colorScheme: process.env.DARK ? 'dark' : 'light' })
  await page.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], playedAny: true })))
  await page.goto('http://localhost:4173/')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.waitForTimeout(2500)
  let found = null
  for (let i = 0; i < 12 && !found; i++) {
    const g = page.getByRole('button', { name: /^Graft:/ }).first()
    if (await g.isEnabled({ timeout: 1500 }).catch(() => false)) await g.click({ timeout: 2000 }).catch(() => {})
    for (let k = 0; k < 12 && !found; k++) {
      await page.waitForTimeout(250)
      found = await page.evaluate(() => {
        const b = document.querySelector('.producer-line')
        if (!b || b.getBoundingClientRect().width === 0) return null
        const r = (e) => { const x = e.getBoundingClientRect(); return [Math.round(x.left), Math.round(x.top), Math.round(x.right), Math.round(x.bottom)] }
        const me = b.getBoundingClientRect()
        const hexes = [...document.querySelectorAll('.region-hex polygon')].filter((p) => { const x = p.getBoundingClientRect(); return x.width && x.left < me.right && me.left < x.right && x.top < me.bottom && me.top < x.bottom }).length
        const lead = document.querySelector('[data-lead]')
        return { parent: b.offsetParent && [b.offsetParent.className, ...r(b.offsetParent)], bubble: r(b), placed: b.dataset.placed, hexesUnder: hexes, lead: lead && r(lead), dock: r(document.querySelector('.cath-dock')), text: b.textContent }
      })
    }
  }
  console.log(w, h, JSON.stringify(found))
  await page.screenshot({ path: `${OUT}/reply-${w}${process.env.DARK ? '-dark' : ''}.png` })
  await page.close()
}
await browser.close()

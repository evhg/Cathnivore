// Plan item 945 probe: a Quick Game's first turn at P and D (seed 7); prints the Hollowell clipboard, Pell's bust, the
// board's box and every region label/badge it might meet, and shoots the table. Needs a preview of dist/ on :4173.
// OUT=<dir>, TAG=<prefix>.
import { chromium } from 'playwright'
const OUT = process.env.OUT ?? '.'
const TAG = process.env.TAG ?? 'shot'
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const [vp, w, h] of [['P', 390, 844], ['D', 1440, 900]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  await page.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], playedAny: true })))
  await page.goto(`http://localhost:4173/cathnivore/?seed=${process.env.SEED ?? 7}`)
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.waitForTimeout(6000)
  const m = await page.evaluate(() => {
    const box = (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom].map(Math.round).join(',') }
    const out = []
    for (const sel of ['.map-wrap', '.papers-placard', '.papers-placard-bust', '.papers-placard-slot', '.papers-placard-chip', '.market-event, [data-event-sign]', '.map-info, [aria-label*="map key" i], .map-wrap > button']) {
      for (const e of document.querySelectorAll(sel)) out.push(`${sel.slice(0, 30)} ${box(e)} ${e.textContent?.trim().slice(0, 30)} fs=${getComputedStyle(e).fontSize}`)
    }
    for (const e of [...document.querySelectorAll('.map-wrap text, .map-wrap [class*=label], .map-wrap [class*=badge]')].slice(0, 40)) {
      const r = e.getBoundingClientRect(); if (r.y < 200 && r.width > 4) out.push(`  lbl ${box(e)} ${e.textContent?.trim().slice(0, 16)}`)
    }
    return out.join('\n')
  })
  console.log(vp, '\n' + m)
  await page.screenshot({ path: `${OUT}/${TAG}-${vp}.png` })
  await page.close()
}
await browser.close()

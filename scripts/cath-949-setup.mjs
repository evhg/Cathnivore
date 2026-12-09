// Plan item 949 line 2 probe: the Quick Game setup at P (and D), the stepper, the board preview and the first step's
// boxes. Needs a preview of dist/ on :4173. OUT=<dir>, TAG=<prefix>.
import { chromium } from 'playwright'
const OUT = process.env.OUT ?? '.'
const TAG = process.env.TAG ?? 'setup'
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const [vp, w, h] of [['P', 390, 844], ['D', 1440, 900]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  await page.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], playedAny: true })))
  await page.goto('http://localhost:4173/cathnivore/?seed=7')
  await page.getByText('Quick Game').click()
  await page.waitForTimeout(2500)
  const m = await page.evaluate(() => {
    const out = []
    const walk = (el, depth) => {
      for (const c of el.children) {
        const r = c.getBoundingClientRect()
        if (r.height < 8 || r.width < 30) continue
        out.push(`${'  '.repeat(depth)}${c.tagName.toLowerCase()}.${[...c.classList].join('.')} ${[r.x, r.y, r.right, r.bottom].map(Math.round).join(',')} ${(c.getAttribute('aria-current') ?? '')} ${c.children.length === 0 ? (c.textContent ?? '').trim().slice(0, 30) : ''}`)
        if (depth < 4) walk(c, depth + 1)
      }
    }
    walk(document.querySelector('main') ?? document.body, 0)
    return out.slice(0, 70).join('\n')
  })
  if (vp === 'P') console.log(m)
  await page.screenshot({ path: `${OUT}/${TAG}-${vp}.png` })
  await page.close()
}
await browser.close()

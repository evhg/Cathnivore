// Plan item 940 probe: a Quick Game's first turn at P and D (seed 7); shoots the table and prints the boxes of the
// game screen's bands (board, HUD, plan strip, table talk, resources, hand, nav). Needs a preview of dist/ on :4173.
// OUT=<dir>, TAG=<prefix>.
import { chromium } from 'playwright'
const OUT = process.env.OUT ?? '.'
const TAG = process.env.TAG ?? 'shot'
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const [vp, w, h] of [['P', 390, 844], ['D', 1440, 900]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  await page.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], playedAny: true })))
  await page.goto('http://localhost:4173/cathnivore/?seed=7' + (process.env.FADE ? '&talkfade' : ''))
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.waitForTimeout(6000)
  for (let i = 0; i < 4; i++) {
    const skip = page.getByRole('button', { name: /^(Skip|Continue|Got it|Start round|Begin)/ })
    if (await skip.count()) await skip.first().click().catch(() => {})
    await page.waitForTimeout(800)
  }
  const m = await page.evaluate(() => {
    const out = []
    const walk = (el, depth) => {
      for (const c of el.children) {
        const r = c.getBoundingClientRect()
        if (r.height < 8 || r.width < 40) continue
        out.push(`${'  '.repeat(depth)}${c.tagName.toLowerCase()}.${[...c.classList].join('.')} ${[r.x, r.y, r.width, r.height].map(Math.round).join(',')}`)
        if (depth < 3) walk(c, depth + 1)
      }
    }
    walk(document.querySelector('.game') ?? document.body, 0)
    const labels = [...document.querySelectorAll('.region-label, [class*=region-name]')].slice(0, 3).map((e) => getComputedStyle(e).fontSize)
    return out.join('\n') + '\nlabels ' + labels.join(' ')
  })
  console.log(vp, '\n' + m)
  await page.screenshot({ path: `${OUT}/${TAG}-${vp}.png` })
  if (process.env.FADE && vp === 'P') {
    await page.waitForTimeout(4500)
    console.log(vp, 'folded', await page.locator('.cath-dock').getAttribute('data-folded'))
    await page.screenshot({ path: `${OUT}/${TAG}-${vp}-folded.png` })
  }
  await page.close()
}
await browser.close()

// Plan item 876 line 2 probe: the desktop table hand (round 1, Quick Game): each card's title size and lines, and
// whether a card's info button sits under its neighbour. Usage: (preview on :4173) node scripts/cathnivore-876-hand.mjs <outprefix>
import { chromium } from '@playwright/test'
const out = process.argv[2] ?? 'c876'
const base = process.env.BASE ?? 'http://localhost:4173'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of (process.env.SIZES ?? '1440x900').split(',').map(s => s.split('x').map(Number))) {
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage()
  await p.goto(`${base}/?e2eHandFan=1`); await p.waitForTimeout(1200)
  await p.getByText('Quick Game').click(); await p.waitForTimeout(800)
  if (process.env.SEED) { const adv = p.getByRole('button', { name: 'Advanced' }); if (await adv.isVisible()) await adv.click(); await p.locator('input[inputmode="numeric"]').fill(process.env.SEED) }
  await p.getByRole('button', { name: 'Start' }).click()
  await p.mouse.move(2, 2)
  await p.waitForTimeout(3500)
  const r = await p.evaluate(() => {
    const cards = [...document.querySelectorAll('.table-hand .action-item')].filter((e) => e.getClientRects().length)
    return cards.map((c, i) => {
      const l = c.querySelector('.action-label')
      const lr = l?.getBoundingClientRect()
      const fs = l ? parseFloat(getComputedStyle(l).fontSize) : 0
      const lh = l ? parseFloat(getComputedStyle(l).lineHeight) || fs * 1.2 : 1
      const info = c.querySelector('.action-info, [aria-label*="nfo"], .tooltip-trigger')
      let covered = null
      if (info) { const ir = info.getBoundingClientRect(); const hit = document.elementFromPoint(ir.left + ir.width / 2, ir.top + ir.height / 2); covered = !!hit && !c.contains(hit) }
      const r = c.getBoundingClientRect()
      return { i, dense: c.dataset.dense !== undefined, wide: c.dataset.wide !== undefined, text: l?.textContent?.slice(0, 40), box: [r.left, r.top, r.width, r.height].map(Math.round), fs, lines: lr ? Math.round(lr.height / lh) : 0, infoCovered: covered }
    })
  })
  console.log(w, h, JSON.stringify(r, null, 0).replace(/},{/g, '},\n{'))
  await p.screenshot({ path: `${out}-${w}.png` })
}
await b.close()

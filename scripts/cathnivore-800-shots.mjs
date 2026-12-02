// Plan item 800: the phone hand at round 1 (fresh Quick Game, seed 7), 390x844 and 375x667, light and dark, plus a
// lifted card, into OUT (default e2e/screenshots/h800). Usage: CATH_URL=http://localhost:4191/ node scripts/cathnivore-800-shots.mjs before
import { chromium, devices } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const base = process.env.CATH_URL ?? 'http://localhost:4191/'
const out = process.env.OUT ?? 'e2e/screenshots/h800'
const tag = process.argv[2] ?? 'after'
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const scheme of ['light', 'dark'])
  for (const [w, h] of [[390, 844], [375, 667]]) {
    const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: h }, colorScheme: scheme })
    const p = await ctx.newPage()
    await p.goto(base)
    await p.getByText('Quick Game').click()
    await p.getByRole('button', { name: 'Start' }).click()
    await p.locator('.action-tray [data-hand-card]').first().waitFor()
    await p.waitForTimeout(2000)
    await p.screenshot({ path: `${out}/${tag}-${scheme}-${w}x${h}.png` })
    const tray = await p.locator('.action-tray').boundingBox()
    if (tray) await p.screenshot({ path: `${out}/${tag}-tray-${scheme}-${w}x${h}.png`, clip: { x: 0, y: Math.max(0, tray.y - 40), width: w, height: Math.min(h - Math.max(0, tray.y - 40), tray.height + 40) } })
    // a card held up: the second whole card in view, focused as a tap leaves it
    await p.evaluate(() => {
      const row = document.querySelector('.action-tray .actions')
      const box = row.getBoundingClientRect()
      const cards = [...row.querySelectorAll(':scope > .action-item[data-hand-card]')].filter((c) => { const r = c.getBoundingClientRect(); return r.left >= box.left && r.right <= box.right })
      cards[1]?.querySelector('button')?.focus({ preventScroll: true })
    })
    await p.waitForTimeout(500)
    if (tray) await p.screenshot({ path: `${out}/${tag}-lift-${scheme}-${w}x${h}.png`, clip: { x: 0, y: Math.max(0, tray.y - 40), width: w, height: Math.min(h - Math.max(0, tray.y - 40), tray.height + 40) } })
    await ctx.close()
  }
await b.close()

// Plan item 799: the desktop rail at round 1 (fresh Quick Game) and after a few moves, 1440 and 1280, light and dark,
// into OUT (default e2e/screenshots/r799). Usage: CATH_URL=http://localhost:4191/ node scripts/cathnivore-799-shots.mjs before
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const base = process.env.CATH_URL ?? 'http://localhost:4191/'
const out = process.env.OUT ?? 'e2e/screenshots/r799'
const tag = process.argv[2] ?? 'after'
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const scheme of ['light', 'dark'])
  for (const w of [1440, 1280]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, colorScheme: scheme })
    const p = await ctx.newPage()
    await p.goto(base)
    await p.getByText('Quick Game').click()
    await p.getByRole('button', { name: 'Start' }).click()
    await p.mouse.move(2, 2)
    await p.waitForTimeout(2500)
    await p.screenshot({ path: `${out}/${tag}-r1-${scheme}-${w}.png` })
    const rail = await p.locator('.actions-sheet').boundingBox()
    if (rail) await p.screenshot({ path: `${out}/${tag}-rail-${scheme}-${w}.png`, clip: rail })
    // round 3 of an autoplayed game: the page with its lines written
    await p.goto(`${base}?e2eAutoplay=1&e2eAutoplayUntil=3`)
    await p.getByText('Quick Game').click()
    await p.getByRole('button', { name: 'Start' }).click()
    await p.waitForFunction(() => Number(document.querySelector('svg.map[data-round]')?.getAttribute('data-round') ?? 0) >= 3, null, { timeout: 90_000 })
    await p.mouse.move(2, 2)
    await p.waitForTimeout(2000)
    const rail3 = await p.locator('.actions-sheet').boundingBox()
    if (rail3) await p.screenshot({ path: `${out}/${tag}-r3-rail-${scheme}-${w}.png`, clip: rail3 })
    await ctx.close()
  }
await b.close()

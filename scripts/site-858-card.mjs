// Plan item 858: the NIGHT SHIFT card on /games/ and the portfolio, shot as elements at P and D (2x). node ... outDir
import { chromium } from '@playwright/test'
const out = process.argv[2]
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [vw, vh, tag] of [[390, 844, 'P'], [1440, 900, 'D']]) {
  const p = await b.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2 })
  await p.goto('http://localhost:4186/games/')
  await p.waitForTimeout(2500)
  await p.locator('.hero-game-nightshift').first().screenshot({ path: `${out}/card-games-${tag}.png` })
  await p.close()
}
await b.close()

// Item 839 shots: the game board at P and D (light and dark), and a 3x zoom of each landmark at D.
import { chromium } from 'playwright'
const url = process.env.URL ?? 'http://localhost:4173/'
const out = process.argv[2] ?? '.'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const scheme of ['light', 'dark']) for (const [w, h, tag] of [[1440, 900, 'D'], [390, 844, 'P']]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, colorScheme: scheme, deviceScaleFactor: tag === 'D' ? 3 : 2 })
  await p.goto(url)
  await p.getByText('Quick Game').click()
  await p.getByRole('button', { name: 'Start' }).click()
  await p.locator('.map-wrap svg.map .board-landmark').first().waitFor()
  await p.waitForTimeout(1200)
  await p.screenshot({ path: `${out}/${tag}-${scheme}.png`, scale: 'css' })
  if (tag === 'D' && scheme === 'light') {
    let i = 0
    for (const lm of await p.locator(".map-wrap svg.map .board-landmark").all()) { const bb = await lm.boundingBox(); await p.screenshot({ path: `${out}/lm-${i++}.png`, clip: { x: bb.x - 10, y: bb.y - 10, width: bb.width + 20, height: bb.height + 20 } }) }
  }
  await p.close()
}
await b.close()

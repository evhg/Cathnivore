// Plan item 814: the desktop table with each Hollowell move hovered (its lines to the board), light and dark.
// Usage: a dist-site preview on :4180, then OUT=<dir> node scripts/cathnivore-814-shots.mjs
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const base = process.env.BASE ?? 'http://localhost:4180'
const out = process.env.OUT ?? 'e2e/screenshots/814'
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[1440, 900], [1280, 800]]) for (const scheme of ['light', 'dark']) {
  const p = await b.newPage({ viewport: { width: w, height: h }, colorScheme: scheme })
  await p.goto(`${base}/cathnivore/?e2eHandFan=1`); await p.waitForTimeout(1200)
  await p.getByText('Quick Game').click(); await p.waitForTimeout(600)
  await p.getByRole('button', { name: 'Start' }).click(); await p.waitForTimeout(2500)
  for (const i of [0, 1]) {
    await p.locator('.plan-strip-item > button:first-child').nth(i).hover(); await p.waitForTimeout(700)
    await p.screenshot({ path: `${out}/plan${i}-${w}-${scheme}.png` })
  }
  await p.close()
}
await b.close()

// Plan item 957: shoots the lab's Cath screens (case board, debrief, upright, class pick) at P/L/D.
// Usage: npx vite games/cathode --port 4191 & OUT=dir TAG=before node scripts/cathode-957-lab.mjs
import { chromium } from '@playwright/test'
const base = process.env.SITE_URL ?? 'http://localhost:4191'
const out = process.env.OUT ?? 'e2e/screenshots'
const tag = process.env.TAG ?? 'now'
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const sizes = { P: [390, 844], L: [844, 390], D: [1440, 900] }
const pick = process.env.ONLY?.split(',')
const screens = [
  ['case', 'screen=caseboard'],
  ['caseall', 'screen=caseboard&jobs=all'],
  ['debrief', 'screen=debrief'],
  ['debriefloud', 'screen=debrief&grade=loud'],
  ['upright', 'screen=upright'],
  ['classpick', 'screen=classpick'],
]
for (const [name, q] of screens) {
  if (pick && !pick.includes(name)) continue
  for (const [k, [width, height]] of Object.entries(sizes)) {
    if (name === 'upright' && k !== 'P') continue
    const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: k !== 'D', isMobile: k !== 'D' })
    p.on('pageerror', (e) => console.log(name, k, 'page error:', e.message))
    await p.goto(`${base}/ui-lab.html?${q}`)
    await p.waitForTimeout(2500)
    await p.screenshot({ path: `${out}/${tag}-${name}-${k}.png` })
    await p.close()
  }
}
await browser.close()

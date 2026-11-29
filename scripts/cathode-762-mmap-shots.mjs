// Plan item 762: the in-game district map (M), which shares the briefing's drawing, at D and L. Slow: the street must
// draw its first frames under SwiftShader (up to a few minutes). Needs a dist-site preview on :4180.
// Usage: node scripts/cathode-762-mmap-shots.mjs <outdir>
import { chromium } from '@playwright/test'
const out = process.argv[2]
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const sizes = { D: [{ viewport: { width: 1440, height: 900 } }, ''], L: [{ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, '&rs=0.5'] }
for (const [s, [o, q]] of Object.entries(sizes)) {
  const ctx = await browser.newContext(o); const p = await ctx.newPage()
  await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await p.goto(`http://localhost:4180/nightshift/?play&class=ghost${q}`)
  await p.waitForFunction(() => (window.cathode?.stats?.frames ?? 0) >= 3, null, { timeout: 400000 }).catch(() => console.log('no frames', s))
  await p.keyboard.press('KeyM')
  await p.waitForSelector('.district-map .dmap-svg', { timeout: 60000 }).catch(() => console.log('no map', s))
  await p.waitForTimeout(2500)
  await p.screenshot({ path: `${out}/mmap-${s}.png` })
  await ctx.close()
}
await browser.close()

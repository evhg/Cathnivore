// Plan item 885: the glass cracking on a chapter-won return, frozen at a few times (P and D; DARK=1 for dark).
//   npx tsx scripts/build-site.ts --only=cathnivore && npx vite preview --outDir dist-site --port 4194 &
//   node scripts/cath-885-crack.mjs http://localhost:4194 <outdir>/<tag>
import { chromium } from '@playwright/test'
const [base, tag] = [process.argv[2], process.argv[3]]
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [n, w, h, touch] of [['P', 390, 844, true], ['D', 1440, 900, false]]) {
  if (process.env.ONLY && process.env.ONLY !== n) continue
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, deviceScaleFactor: 2, colorScheme: process.env.DARK ? 'dark' : 'light' })
  const p = await ctx.newPage()
  await p.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], tutorialDone: true })))
  await p.goto(`${base}/cathnivore/?e2eAutoplay=1`)
  await p.getByRole('button', { name: 'Campaign' }).click()
  await p.getByRole('button', { name: /^Fresh Meat/ }).first().click()
  await p.getByRole('button', { name: 'Continue' }).click()
  await p.locator('.end-screen').waitFor({ timeout: 60_000 })
  await p.getByRole('button', { name: 'Continue' }).click()
  await p.locator('.scene').waitFor()
  for (let i = 0; i < 30 && (await p.locator('.scene').count()) > 0; i++) await p.getByRole('button', { name: /Continue|Next/ }).first().click()
  await p.locator('[data-glass]').first().waitFor({ timeout: 8000 })
  if (n === 'D') await p.mouse.move(2, 2)
  for (const t of [120, 300, 520, 800, 1150]) {
    await p.evaluate((t) => { for (const a of document.getAnimations()) { const el = a.effect?.target; if (el && el.closest && el.closest('.cmp-glass')) { a.pause(); a.currentTime = t } } }, t)
    await p.waitForTimeout(60)
    const box = await p.locator('[data-region="brindleHills"]').boundingBox()
    await p.screenshot({ path: `${tag}-${n}-${t}.png`, clip: { x: Math.max(0, box.x - box.width * 0.8), y: Math.max(0, box.y - box.height * 0.6), width: box.width * 2.8, height: box.height * 2.4 } })
  }
  await p.screenshot({ path: `${tag}-${n}-full.png` })
  await ctx.close()
}
await b.close()

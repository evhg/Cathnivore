// Plan item 931 probe (lane A, the moment's timing): shoots a round-cleared rosette (with its coins) and the level-won sheet at P and D.
// SHOT=<dir> (default e2e/screenshots/s931). Needs a dist-site preview on :4186 (SITE_URL overrides).
import { chromium } from 'playwright'
const base = process.env.SITE_URL ?? 'http://localhost:4186'
const dir = process.env.SHOT ?? 'e2e/screenshots/s931'
const tag = process.env.TAG ?? 'now'
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const [name, w, h] of [['P', 390, 844], ['D', 1440, 900]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } })
  const page = await ctx.newPage()
  await page.goto(`${base}/hedgerow/?sandbox=1&2d`)
  await page.evaluate(() => {
    const stars = Object.fromEntries(Array.from({ length: 4 }, (_, i) => [String(i + 1), 3]))
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { 5: true }, seen: {}, tips: { all: true } }))
  })
  await page.goto(`${base}/hedgerow/?sandbox=1&2d&level=5`)
  await page.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60_000 })
  for (let i = 0; i < 8 && !(await page.locator('#screen-play:visible').count()); i++) {
    await page.getByRole('button', { name: /next|skip|start|begin|continue/i }).first().click().catch(() => {})
    await page.waitForTimeout(300)
  }
  await page.waitForTimeout(800)
  await page.evaluate(() => window.hedgerow.rosette(2, 40, true))
  for (const t of [120, 400, 900]) {
    await page.waitForTimeout(t === 120 ? 120 : t === 400 ? 280 : 500)
    await page.screenshot({ path: `${dir}/${tag}-round-${name}-${t}.png` })
  }
  const t0 = Date.now()
  await page.evaluate(() => { window.hedgerow.game().phase = 'won' })
  await page.locator('#dlg-result[open]').waitFor({ timeout: 15_000 })
  const opened = Date.now() - t0
  for (const t of [300, 1200, 2500]) {
    await page.waitForTimeout(t === 300 ? 300 : t === 1200 ? 900 : 1300)
    await page.screenshot({ path: `${dir}/${tag}-win-${name}-${t}.png` })
  }
  const anims = await page.evaluate(() => document.getAnimations().filter((a) => a.effect?.getTiming).map((a) => {
    const t = a.effect.getTiming(); const el = a.effect.target
    return `${el?.id || el?.className?.baseVal || el?.className || '?'} ${a.animationName ?? ''} d=${t.delay} dur=${t.duration} it=${t.iterations}`
  }).filter((s) => !s.includes('it=Infinity')))
  console.log(name, 'opened after', opened, 'ms'); console.log(anims.slice(0, 40).join('\n'))
  // The act map: its stops' stars.
  await ctx.close()
}
await browser.close()

// Plan item 830: frames of the chapter-complete moment (win chapter 1 by autoplay, back to the map), so the colour
// flood and the seal can be looked at. Usage: npx vite preview --outDir dist --port 4191 &
//   BASE=http://localhost:4191/ OUT=<dir> TAG=after [ONLY=P|D] [RM=1] node scripts/campaign-830-flood.mjs
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const base = process.env.BASE ?? 'http://localhost:4191/'
const out = process.env.OUT ?? 'e2e/screenshots/c830f'
const tag = process.env.TAG ?? 'now'
mkdirSync(out, { recursive: true })
const SIZES0 = { P: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, D: { viewport: { width: 1440, height: 900 } } }
const SIZES = process.env.ONLY ? { [process.env.ONLY]: SIZES0[process.env.ONLY] } : SIZES0
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [s, o] of Object.entries(SIZES)) {
  const ctx = await browser.newContext({ ...o, reducedMotion: process.env.RM ? 'reduce' : 'no-preference' })
  const p = await ctx.newPage()
  await p.addInitScript(() => { if (!localStorage.getItem('cathnivore:campaign:v1')) localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], tutorialDone: true })) })
  await p.goto(base + '?e2eAutoplay=1')
  await p.getByRole('button', { name: 'Campaign' }).click()
  await p.getByRole('button', { name: /^Fresh Meat/ }).first().click()
  await p.getByRole('button', { name: 'Continue' }).click()
  await p.locator('.end-screen').waitFor({ timeout: 60_000 })
  await p.getByRole('button', { name: 'Continue' }).click()
  await p.locator('.scene').waitFor()
  for (let i = 0; i < 30 && (await p.locator('.scene').count()) > 0; i++) await p.getByRole('button', { name: /Continue|Next/ }).first().click()
  await p.locator('.cmp-map').waitFor()
  await p.mouse.move(2, 2)
  const t0 = Date.now()
  for (const at of [0, 600, 850, 1100, 1400, 1900, 2800, 4200]) {
    const wait = at - (Date.now() - t0)
    if (wait > 0) await p.waitForTimeout(wait)
    const phase = await p.locator('.cmp-map').getAttribute('data-phase')
    const r = await p.locator('.cmp-flood-disc').first().getAttribute('r').catch(() => '-')
    console.log(s, at, phase, 'disc r', r)
    await p.screenshot({ path: `${out}/${tag}-${s}-${String(at).padStart(4, '0')}.png` })
  }
  await ctx.close()
}
await browser.close()

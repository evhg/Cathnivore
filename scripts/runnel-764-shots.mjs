// Plan item 764: Runnel's valley round the board, unsolved and solved, at P (390x844) and D (1440x900), at three
// hours. Usage: npx vite preview --outDir dist-site --port 4186 &  OUT=<dir> node scripts/runnel-764-shots.mjs
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const base = process.env.BASE ?? 'http://localhost:4186'
const out = process.env.OUT ?? 'e2e/screenshots/r764'
mkdirSync(out, { recursive: true })
const SIZES = { P: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, D: { viewport: { width: 1440, height: 900 } } }
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [s, o] of Object.entries(SIZES))
  for (const sky of (process.env.SKIES ?? 'dusk,clear;noon,clear;morning,drizzle').split(';'))
    for (const solved of [false, true]) {
      const ctx = await browser.newContext({ ...o, reducedMotion: 'reduce' })
      const p = await ctx.newPage()
      await p.goto(`${base}/runnel/?nohelp${solved ? '&shotsolve' : ''}&sky=${sky}`)
      if (solved) { await p.waitForSelector('[data-last]'); await p.waitForTimeout(400); await p.locator('[data-last]').click(); await p.waitForTimeout(3500); await p.keyboard.press('Escape') }
      await p.waitForTimeout(1500)
      const tag = `${s}-${sky.replace(',', '-')}${solved ? '-solved' : ''}`
      await p.screenshot({ path: `${out}/${tag}.png` })
      console.log(tag, JSON.stringify(await p.evaluate(() => {
        const r = (q) => { const b = document.querySelector(q)?.getBoundingClientRect(); return b && b.width ? [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)] : null }
        return { board: r('#board'), spring: r('.spring-house'), valley: r('#valley, .valley') }
      })))
      await ctx.close()
    }
await browser.close()

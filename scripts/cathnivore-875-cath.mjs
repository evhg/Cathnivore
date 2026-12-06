// Plan item 875: Cath presents the campaign map. Shots P/D and a probe of her figure, body, crates, the standard and
// her pointing hand against the chosen chapter's first region.
// Usage: npx vite preview --port 4190 &  OUT=<dir> TAG=before node scripts/cathnivore-875-cath.mjs  (SIZES=D,D1280 WON=1)
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const base = process.env.BASE ?? 'http://localhost:4190/'
const out = process.env.OUT ?? 'e2e/screenshots/c875'
const tag = process.env.TAG ?? 'now'
const CH = ['fresh-meat', 'word-of-mouth', 'growing-season', 'the-plan', 'friends-in-low-places', 'kingsmarket']
mkdirSync(out, { recursive: true })
const ALL = { P: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, D: { viewport: { width: 1440, height: 900 } }, D1280: { viewport: { width: 1280, height: 800 } }, D1920: { viewport: { width: 1920, height: 1080 } }, D1100: { viewport: { width: 1100, height: 800 } } }
const names = (process.env.SIZES ?? 'P,D,D1280,D1920').split(',')
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const s of names) {
  const won = +(process.env.WON ?? 1)
  const ctx = await browser.newContext({ ...ALL[s], reducedMotion: 'reduce' })
  const p = await ctx.newPage()
  await p.addInitScript(([c]) => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: c, tutorialDone: true })), [CH.slice(0, won)])
  await p.goto(base)
  await p.getByRole('button', { name: 'Campaign' }).click()
  await p.mouse.move(2, 2)
  await p.waitForTimeout(1500)
  await p.screenshot({ path: `${out}/${tag}-${s}.png` })
  const r = await p.evaluate(() => {
    const bx = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.right), Math.round(b.bottom)] }
    return {
      fig: bx('.cmp-map-host .cmp-header-cath') ?? bx('.cmp-header-cath'), body: bx('.cmp-map-host .cath-body'), crates: bx('.cmp-map-host .produce-crates'),
      hand: bx('.cmp-map-host [data-hand="point"]') ?? bx('.cmp-map-host .cath-hand-r'), standard: bx('.cmp-standard'), map: bx('.cmp-map'), atlas: bx('.cmp-map-svg') ?? bx('.cmp-map svg'), rail: bx('.chapter-list'), line: bx('.cmp-cath-line'),
      chosen: document.querySelector('.cmp-cath')?.getAttribute('data-chapter'), pose: document.querySelector('.cmp-cath')?.getAttribute('data-pose'),
    }
  })
  console.log(s, JSON.stringify(r))
  await ctx.close()
}
await browser.close()

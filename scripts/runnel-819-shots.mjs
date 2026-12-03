// Plan item 819: the board's box unsolved vs solved, and the result card's overlap with the hexes.
// Usage: preview dist-site on :4180; OUT=<dir> TAG=before node scripts/runnel-819-shots.mjs
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const base = process.env.BASE ?? 'http://localhost:4180'
const out = process.env.OUT ?? 'e2e/screenshots/r819'
const tag = process.env.TAG ?? 'now'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const sizes = { D: { viewport: { width: 1440, height: 900 } }, D1280: { viewport: { width: 1280, height: 720 } }, D1100: { viewport: { width: 1100, height: 700 } }, P: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } }
const boxOf = (p) => p.evaluate(() => {
  const ps = [...document.querySelectorAll('#board polygon.tile')].map((e) => e.getBoundingClientRect())
  const b = { l: Math.min(...ps.map((r) => r.left)), t: Math.min(...ps.map((r) => r.top)), r: Math.max(...ps.map((r) => r.right)), b: Math.max(...ps.map((r) => r.bottom)) }
  const s = document.querySelector('.win-strip:not([hidden])')?.getBoundingClientRect()
  let over = 0
  if (s) for (const r of ps) { const w = Math.min(r.right, s.right) - Math.max(r.left, s.left), h = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top); if (w > 4 && h > 4) over++ }
  return { board: Object.values(b).map(Math.round), strip: s ? [s.left, s.top, s.right, s.bottom].map(Math.round) : null, hexesUnderCard: over }
})
// TAP=1: the real last tap (shotsolve), shot 0, 400, 1200 and 2500 ms after it
if (process.env.TAP) {
  for (const [s, opts] of Object.entries(sizes)) {
    if (s === 'D1100') continue
    const ctx = await browser.newContext(opts)
    const p = await ctx.newPage()
    await p.goto(`${base}/runnel/?nohelp&shotsolve`)
    await p.locator('[data-last]').waitFor()
    await p.waitForTimeout(1200)
    await p.locator('[data-last]').click()
    let t = 0
    for (const ms of [0, 400, 1200, 2500]) {
      await p.waitForTimeout(ms - t); t = ms
      await p.screenshot({ path: `${out}/${tag}-tap-${s}-${ms}.png` })
    }
    console.log(s, 'tap', JSON.stringify(await boxOf(p)))
    await ctx.close()
  }
  await browser.close()
  process.exit(0)
}
for (const [s, opts] of Object.entries(sizes)) {
  for (const scheme of ['light', 'dark']) {
    if (scheme === 'dark' && s !== 'D' && s !== 'P') continue
    const ctx = await browser.newContext({ ...opts, colorScheme: scheme })
    const p = await ctx.newPage()
    await p.goto(`${base}/runnel/`)
    await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, climbDone: true, seenHelp: true })))
    await p.goto(`${base}/runnel/?nohelp`); await p.waitForTimeout(2000)
    const a = await boxOf(p)
    if (scheme === 'light') await p.screenshot({ path: `${out}/${tag}-${s}-0.png` })
    await p.goto(`${base}/runnel/?shotwin&nohelp`)
    for (const ms of [400, 1200, 4000]) {
      await p.waitForTimeout(ms === 400 ? 400 : ms === 1200 ? 800 : 2800)
      await p.screenshot({ path: `${out}/${tag}-${s}-${scheme}-${ms}.png` })
    }
    const b = await boxOf(p)
    console.log(s, scheme, 'unsolved', JSON.stringify(a.board), 'solved', JSON.stringify(b))
    await ctx.close()
  }
}
await browser.close()

// Plan item 941 probe: Runnel's phone almanac card under the board, fresh / played / solved, P and D.
// SHOT=<dir> TAG=<prefix>; needs a dist-site preview (SITE_URL, default :4175).
import { chromium } from 'playwright'
const base = process.env.SITE_URL ?? 'http://localhost:4175'
const dir = process.env.SHOT ?? 'e2e/screenshots/s941'
const tag = process.env.TAG ?? 'x'
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
const today = new Date().toISOString().slice(0, 10)
const day = (i) => new Date(Date.parse(`${today}T00:00:00Z`) - i * 86_400_000).toISOString().slice(0, 10)
const played = {}
for (const i of [1, 2, 3, 5, 8, 9, 12]) played[day(i)] = { number: 100 - i, timeMs: 90_000 + i * 1000, taps: 20 + i, par: 22 }
const saves = {
  fresh: { version: 1, daily: {}, practice: {}, results: {}, bestPractice: {}, practiceSolved: 0, seenHelp: true, climbDone: true },
  played: { version: 1, daily: {}, practice: {}, results: played, bestPractice: {}, practiceSolved: 0, seenHelp: true, climbDone: true },
}
for (const [name, w, h] of [['P', 390, 844], ['D', 1440, 900]]) {
  for (const [sv, url] of [['fresh', '/runnel/?nohelp'], ['played', '/runnel/?nohelp'], ['solved', '/runnel/?shotwin&nohelp']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: process.env.DARK ? 'dark' : 'light' })
    const page = await ctx.newPage()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const save = saves[sv] ?? saves.played
    await page.addInitScript((s) => localStorage.setItem('runnel:v1', JSON.stringify(s)), save)
    await page.goto(`${base}${url}`)
    await page.waitForTimeout(1800)
    const m = await page.evaluate(() => {
      const r = (q) => { const e = document.querySelector(q); if (!e || !e.offsetParent) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round) }
      return { board: r('#board'), pal: r('#phone-almanac'), card: r('#phone-card'), cells: document.querySelectorAll('#pc-cal i').length, doc: document.documentElement.scrollHeight }
    })
    console.log(tag, name, sv, JSON.stringify(m))
    await page.screenshot({ path: `${dir}/${tag}-${name}-${sv}.png`, fullPage: name === 'P' })
    await ctx.close()
  }
}
await browser.close()

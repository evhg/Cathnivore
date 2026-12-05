// Plan item 873: the almanac on a fresh save (no history) and after the first solve, P and D (DARK=1 for dark).
//   node scripts/runnel-873-shots.mjs http://localhost:4186 <outdir>/<tag> [fresh|solved]
import { chromium } from '@playwright/test'
const [base, tag, mode = 'fresh'] = [process.argv[2], process.argv[3], process.argv[4]]
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [n, w, h, touch] of [['P', 390, 844, true], ['D', 1440, 900, false]]) {
  if (process.env.ONLY && process.env.ONLY !== n) continue
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, colorScheme: process.env.DARK ? 'dark' : 'light' })
  const p = await ctx.newPage()
  await p.goto(`${base}/runnel/?nohelp`)
  await p.evaluate((mode) => {
    const today = new Date().toISOString().slice(0, 10)
    const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
    const base = { version: 1, climbDone: true, seenHelp: true }
    if (mode === 'solved') Object.assign(base, { results: { [y]: { number: 1, timeMs: 60000, taps: 20, par: 22 } } })
    localStorage.setItem('runnel:v1', JSON.stringify(base))
  }, mode)
  await p.goto(`${base}/runnel/?nohelp`)
  await p.waitForSelector('#board polygon.tile')
  await p.waitForTimeout(1500)
  const zeros = await p.evaluate(() => [...document.querySelectorAll('.num')].filter((e) => e.offsetParent !== null && e.textContent.trim() === '0').map((e) => e.closest('[class]')?.parentElement?.className))
  console.log(n, 'visible zeros:', JSON.stringify(zeros))
  await p.screenshot({ path: `${tag}-${n}.png` })
  await ctx.close()
}
await b.close()

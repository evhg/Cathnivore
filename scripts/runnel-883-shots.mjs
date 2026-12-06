// Plan item 883: Runnel's water, unsolved and solved, P and D (plus a 2x crop of the board).
//   npx tsx scripts/build-site.ts --only=runnel && npx vite preview --outDir dist-site --port 4194 &
//   node scripts/runnel-883-shots.mjs http://localhost:4194 <outdir>/<tag>
import { chromium } from '@playwright/test'
const [base, tag] = [process.argv[2], process.argv[3]]
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [n, w, h, touch] of [['P', 390, 844, true], ['D', 1440, 900, false]]) {
  if (process.env.ONLY && process.env.ONLY !== n) continue
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, deviceScaleFactor: 2, colorScheme: process.env.DARK ? 'dark' : 'light', reducedMotion: process.env.RM ? 'reduce' : 'no-preference' })
  const p = await ctx.newPage()
  await p.goto(`${base}/runnel/?nohelp`)
  await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('runnel:v1') ?? '{}'), version: 1, climbDone: true, seenHelp: true })))
  await p.goto(`${base}/runnel/?nohelp`)
  await p.waitForSelector('#board polygon.tile')
  await p.waitForTimeout(2000)
  await p.screenshot({ path: `${tag}-${n}-open.png` })
  await p.locator('#board').screenshot({ path: `${tag}-${n}-open-board.png` })
  await p.goto(`${base}/runnel/?shotwin&nohelp`)
  for (const t of [300, 700, 1300]) { await p.waitForTimeout(t === 300 ? 300 : 400); if (process.env.FRAMES) await p.locator('#board').screenshot({ path: `${tag}-${n}-flow${t}.png` }) }
  await p.waitForTimeout(4000)
  await p.screenshot({ path: `${tag}-${n}-solved.png` })
  await p.locator('#board').screenshot({ path: `${tag}-${n}-solved-board.png` })
  await ctx.close()
}
await b.close()

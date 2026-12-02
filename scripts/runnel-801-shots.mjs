// Plan item 801: a phone solve shot at the peek and opened, light/dark/reduced motion: node scripts/runnel-801-shots.mjs <base> <tag>
import { chromium } from '@playwright/test'
const [base, tag] = [process.argv[2], process.argv[3]]
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const scheme of ['light', 'dark']) for (const rm of ['no-preference', 'reduce']) {
  if (rm === 'reduce' && scheme === 'dark') continue
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: scheme, reducedMotion: rm })
  const p = await ctx.newPage()
  await p.goto(`${base}/runnel/?nohelp&shotsolve&sky=noon,clear`)
  await p.waitForSelector('[data-last]'); await p.waitForTimeout(500)
  await p.locator('[data-last]').click()
  await p.locator('#win-strip').waitFor({ state: 'visible' }); await p.waitForTimeout(1200)
  const m = () => p.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); return JSON.stringify({ strip: [r('#win-strip').top, r('#win-strip').height], garden: [r('.bea-garden').top, r('.bea-garden').bottom], board: r('#board').width }) })
  console.log(scheme, rm, 'peek', await m())
  await p.screenshot({ path: `/tmp/claude-0/b68/${tag}-${scheme}-${rm}-peek.png` })
  await p.locator('#strip-more').click(); await p.waitForTimeout(500)
  console.log(scheme, rm, 'open', await m())
  await p.screenshot({ path: `/tmp/claude-0/b68/${tag}-${scheme}-${rm}-open.png` })
  await ctx.close()
}
await b.close()

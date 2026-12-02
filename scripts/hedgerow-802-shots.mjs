// Plan item 802: Hedgerow 2D lorries up close: a round under way on levels 27 and 34 at 1440x900 (2x), the full frame
// and the lane crops, into <out>/<tag>-l<level>[-crop].png.   node scripts/hedgerow-802-shots.mjs <base> <out> <tag>
import { chromium } from '@playwright/test'
const [base, out, tag] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
const crops = { 27: { x: 260, y: 260, width: 360, height: 560 }, 34: { x: 300, y: 90, width: 260, height: 790 } }
for (const level of [27, 34]) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
  const p = await ctx.newPage()
  await p.goto(`${base}/hedgerow/?2d`)
  await p.evaluate(() => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: {}, seenBefore: { 27: true, 34: true } })))
  await p.goto(`${base}/hedgerow/?sandbox=1&level=${level}&2d`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
  await p.waitForTimeout(800)
  await p.evaluate(() => { const hg = window.hedgerow, g = hg.game(); hg.arm?.(g); hg.sendWave(g, true); hg.sendWave(g, true) })
  for (let i = 0; i < 14; i++) {
    await p.waitForTimeout(600)
    await p.evaluate(() => document.querySelector('.intro:not([hidden]) .intro-go')?.click())
  }
  // a few hits on the leaders, and the property mix of a late round (sealed 8, reefer 16, airborne 32, plated 2), so the
  // roof stamps show without playing to round 18
  await p.evaluate(() => { const g = window.hedgerow.game(); const pms = [8, 16, 32, 2, 8 | 16, 0]; g.enemies.forEach((e, i) => { e.pm = pms[i % pms.length]; if (i % 3 === 0) e.hp = Math.max(1, e.hp * 0.4) }) })
  // DAMAGE=1: every fourth vehicle a ten-layer skip lorry at 40% or 20% (item 802's damaged state)
  if (process.env.DAMAGE) await p.evaluate(() => { window.hedgerow.game().enemies.forEach((e, i) => { if (i % 4 === 0) { e.kind = 'skip'; e.pm = 0; e.maxHp = 10; e.hp = i % 8 ? 4 : 2 } }) })
  await p.waitForTimeout(400)
  console.log(level, await p.evaluate(() => window.hedgerow.game().enemies.map((e) => `${e.kind}${e.pm ? ':' + e.pm : ''}`).join(' ')))
  await p.screenshot({ path: `${out}/${tag}-l${level}.png` })
  await p.screenshot({ path: `${out}/${tag}-l${level}-crop.png`, clip: crops[level] })
  await ctx.close()
}
await b.close()

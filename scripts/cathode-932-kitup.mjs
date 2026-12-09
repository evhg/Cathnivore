// Plan item 932: shoots the class pick's kit-up per class (the audition held at U, default 0.3), at P (390x844) and
// D (1440x900), and prints the stage's data-pose/data-in-hand. Usage: node scripts/cathode-932-kitup.mjs <base-url> <out-dir> <tag>
import { chromium } from '@playwright/test'
const [base = 'http://localhost:4186', out = '.', tag = 'k'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined })
const sizes = { P: { width: 390, height: 844 }, D: { width: 1440, height: 900 } }
const classes = (process.env.CLASSES || 'ghost,butcher,gunslinger,wirewitch,fixer').split(',')
const u = Number(process.env.U || 0.3)
for (const [sz, vp] of Object.entries(sizes)) {
  if (process.env.SIZES && !process.env.SIZES.includes(sz)) continue
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: sz === 'P', isMobile: sz === 'P' })
  const p = await ctx.newPage()
  await p.goto(`${base}/nightshift/?shot`)
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'high' })) })
  for (const c of classes) {
    await p.goto(`${base}/nightshift/?front=classpick&shot&t=8&class=${c}`)
    await p.waitForFunction(() => window.cathodeFront?.ready === true, null, { timeout: 150_000 })
    await p.evaluate(([c, u]) => { const sc = window.cathodeFront.scene(); sc.wardrobe(c, true); sc.cath.play(c, u) }, [c, u])
    await p.waitForTimeout(Number(process.env.WAIT || 6000))
    const d = await p.evaluate(() => { const e = document.querySelector('canvas[data-class]'); return `${e?.dataset.pose}/${e?.dataset.inHand}` })
    console.log(sz, c, d)
    await p.screenshot({ path: `${out}/${tag}-${c}-${sz}.png` })
  }
  await ctx.close()
}
await b.close()

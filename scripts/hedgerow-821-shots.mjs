// Plan item 821: field Cath in 3D at P and D (level 27, default camera): her box and a 3x crop, per pose.
// OUT=dir node scripts/hedgerow-821-shots.mjs <tag>  (a dist-site preview on :4175)
import { chromium } from '@playwright/test'
const tag = process.argv[2] ?? 'after', out = process.env.OUT ?? 'e2e/screenshots/h821'
const lvl = Number(process.env.LEVEL ?? 27)
const poses = (process.env.POSES ?? 'rest').split(',')
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [s, o] of [['D', { viewport: { width: 1440, height: 900 } }], ['P', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }]]) {
  const ctx = await b.newContext(o); const p = await ctx.newPage()
  await p.goto('http://localhost:4175/hedgerow/?sandbox=1')
  await p.evaluate((l) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: l - 1 }, (_, i) => [String(i + 1), 3])), seenBefore: { [l]: true }, seen: {}, tips: { all: true } })), lvl)
  await p.goto(`http://localhost:4175/hedgerow/?sandbox=1&level=${lvl}`)
  await p.waitForFunction(() => !!window.hedgerow?.game() && !!window.hedgerow.figureBox?.(), null, { timeout: 90000 })
  await p.waitForTimeout(8000)
  for (const pose of poses) {
    // Each pose from its own engine event: a pie thrown at the field's middle, a cleared round, a leak.
    const ev = { pie: { type: 'pie', x: 8, y: 8 }, cheer: { type: 'cleared' }, worried: { type: 'leak', x: 1, y: 1, lost: 1 } }[pose]
    if (ev) await p.evaluate((e) => window.hedgerow.game().events.push(e), ev)
    await p.waitForTimeout(pose === 'rest' ? 0 : pose === 'pie' ? 40 : 500)
    const f = await p.evaluate(() => window.hedgerow.figureBox())
    const mood = await p.evaluate(() => window.hedgerow.heroMood())
    console.log(s, pose, mood, JSON.stringify(f))
    await p.screenshot({ path: `${out}/${tag}-${s}-${pose}.png` })
    const pad = 24, x = Math.max(0, f.x - pad), y = Math.max(0, f.y - pad)
    await p.screenshot({ path: `${out}/${tag}-${s}-${pose}-crop.png`, clip: { x, y, width: f.w + 2 * pad, height: f.h + 2 * pad }, scale: 'device' })
  }
  await ctx.close()
}
await b.close()

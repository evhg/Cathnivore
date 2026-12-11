// Plan item 989 shots: l27, l34 2D at P and D mid-battle (plan-shots' battle), plus the depot-area numbers.
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const base = process.env.BASE, out = process.env.OUT, modes = (process.env.MODES ?? '2d').split(',')
mkdirSync(out, { recursive: true })
const SIZES = { P: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }, D: { viewport: { width: 1440, height: 900 } } }
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [s, opts] of Object.entries(SIZES)) {
  const ctx = await browser.newContext(opts); const p = await ctx.newPage()
  await p.goto(`${base}/hedgerow/?2d`)
  await p.evaluate(() => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [String(i + 1), 3])), seenBefore: { 21: true, 27: true, 34: true }, tips: { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true, all: true } })))
  for (const lv of [27, 34]) for (const mode of modes) {
    await p.goto(`${base}/hedgerow/?sandbox=1&level=${lv}${mode === '2d' ? '&2d' : ''}`)
    await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
    await p.waitForTimeout(mode === '2d' ? 1000 : 5000)
    await p.evaluate(() => {
      const hg = window.hedgerow, g = hg.game()
      const path = [...(g.level.path ?? []), ...(g.level.path2 ?? [])]
      const near = (c, r) => Math.min(...path.map(([pc, pr]) => Math.abs(pc - c) + Math.abs(pr - r)))
      const spots = []
      for (let r = 0; r < g.level.rows; r++) for (let c = 0; c < g.level.cols; c++) spots.push([near(c, r), c, r])
      const cover = (c, r) => path.filter(([pc, pr]) => Math.hypot(pc - c, pr - r) <= 2.2).length
      spots.sort((a, b) => (a[0] > 1) - (b[0] > 1) || cover(b[1], b[2]) - cover(a[1], a[2]) || a[0] - b[0])
      const kinds = g.level.towers; let n = 0
      for (const [, c, r] of spots) { if (n >= 8) break; if (hg.place(g, kinds[n % kinds.length], c, r).ok) n++ }
      hg.arm?.(g); hg.sendWave(g, true)
    })
    for (let i = 0; i < 14; i++) {
      await p.waitForTimeout(700)
      await p.evaluate(() => document.querySelector('.intro:not([hidden]) .intro-go')?.click())
      if (await p.evaluate(() => window.hedgerow.game().enemies.length >= 3)) break
    }
    await p.waitForTimeout(Number(process.env.WAIT ?? 2500))
    const info = await p.evaluate(() => ({
      boards: [...document.querySelectorAll('.depot-board, .gate-plate[data-leaving]:not([hidden])')].map((b) => b.textContent),
      cols: (window.hedgerow.convoy?.()?.cols ?? []).map((c) => JSON.stringify(c)),
      queue: window.hedgerow.game().spawnQueue.length,
    }))
    console.log(s, lv, mode, JSON.stringify(info))
    await p.screenshot({ path: `${out}/l${lv}-${mode}-${s}.png` })
  }
  await ctx.close()
}
await browser.close()

// item 806 shots: l34 (and l27) mid-round, 2D (and 3D at D), several frames; also dumps label boxes.
import { chromium } from '@playwright/test'
const out = process.argv[2]; const base = process.env.URL ?? 'http://localhost:4190'
const b = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
const stars = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [String(i + 1), 3]))
const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
for (const [name, vw, vh, lvl, mode] of [['P', 390, 844, 34, '&2d'], ['D', 1440, 900, 34, '&2d'], ['P27', 390, 844, 27, '&2d'], ['D3d', 1440, 900, 34, '']]) {
  const p = await b.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 })
  await p.goto(`${base}/hedgerow/?sandbox=1${mode}`)
  await p.evaluate(([s, t, l]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [l]: true }, seen: {}, tips: t })), [stars, tips, lvl])
  await p.goto(`${base}/hedgerow/?sandbox=1${mode}&level=${lvl}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90000 })
  await p.addStyleTag({ content: '#intro { display: none !important; }' })
  await p.evaluate(() => {
    const h = window.hedgerow; const g = h.game()
    const path = [...g.level.path, ...(g.level.path2 ?? [])]
    const near = (c, r) => Math.min(...path.map(([pc, pr]) => Math.abs(pc - c) + Math.abs(pr - r)))
    const spots = []
    for (let r = 0; r < g.level.rows; r++) for (let c = 0; c < g.level.cols; c++) spots.push([near(c, r), c, r])
    spots.sort((a, b) => a[0] - b[0] || a[1] - b[1])
    let n = 0
    for (const [, c, r] of spots) { if (n >= 12) break; if (h.place(g, g.level.towers[n % g.level.towers.length], c, r).ok) n++ }
    h.arm?.(g); for (let i = 0; i < 4; i++) h.sendWave(g, true)
  })
  for (let i = 0; i < 3; i++) {
    await p.waitForTimeout(mode ? 2500 : 6000)
    await p.screenshot({ path: `${out}/${name}-${i}.png`, timeout: 60000 })
  }
  await p.close()
}
await b.close()

// item 815 shots: level 27 in 3D mid-round (P and D), several frames, plus a close crop of the fleet.
import { chromium } from '@playwright/test'
const out = process.argv[2]; const base = process.env.URL ?? 'http://localhost:4190'
const lvl = Number(process.env.LEVEL ?? 27)
const b = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
const stars = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [String(i + 1), 3]))
const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
for (const [name, vw, vh, dsf] of [['D', 1440, 900, 1], ['P', 390, 844, 2]]) {
  const p = await b.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: dsf })
  await p.goto(`${base}/hedgerow/?sandbox=1`)
  await p.evaluate(([s, t, l]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [l]: true }, seen: {}, tips: t })), [stars, tips, lvl])
  await p.goto(`${base}/hedgerow/?sandbox=1&level=${lvl}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90000 })
  await p.addStyleTag({ content: '#intro { display: none !important; }' })
  await p.evaluate(() => { const h = window.hedgerow; const g = h.game(); h.arm?.(g); for (let i = 0; i < 3; i++) h.sendWave(g, true) })
  for (let i = 0; i < 3; i++) {
    await p.waitForTimeout(7000)
    await p.screenshot({ path: `${out}/${name}-${i}.png`, timeout: 90000 })
  }
  await p.close()
}
await b.close()

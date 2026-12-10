// Plan item 975: Hedgerow 3D on an upright phone at a round's start: the HUD's controls and chips against the
// placeable plots, the sky band over the field, and whether each depot stands in the canvas.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const level of [27, 34]) for (const [w, h] of [[390, 844], [375, 667]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
  await p.evaluate((l) => { const stars = {}; for (let i = 1; i < l; i++) stars[i] = 3; localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { [l]: true }, seen: {}, tips: { all: true } })) }, level)
  await p.goto(`${base}/hedgerow/?sandbox=1&level=${level}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90000 })
  await p.waitForTimeout(6000)
  await p.evaluate(() => window.hedgerow.sendWave(window.hedgerow.game(), true))
  await p.waitForTimeout(3000)
  for (let i = 0; i < 3; i++) { const g = p.getByRole('button', { name: 'Got it' }); if (await g.isVisible().catch(() => false)) { await g.click(); await p.waitForTimeout(1500) } }
  const r = await p.evaluate(() => {
    const plots = window.hedgerow.plotBoxes()
    const canvas = document.querySelector('canvas').getBoundingClientRect()
    const meets = (a, c) => a.left < c.x + c.w - 2 && c.x + 2 < a.right && a.top < c.y + c.h - 2 && c.y + 2 < a.bottom
    const over = {}
    for (const e of document.querySelectorAll('#btn-field-fit, .depot-chip, .depot-off, [data-depot-off], .gate-plate, [class*=edge-chip], .toast, #field-ticker, .field-ticker')) {
      const a = e.getBoundingClientRect()
      if (!a.width || getComputedStyle(e).visibility === 'hidden') continue
      const n = plots.filter((c) => meets(a, c)).length
      over[e.id || e.className.toString().split(' ')[0]] = { box: [a.left, a.top, a.right, a.bottom].map(Math.round), plots: n }
    }
    const top = Math.min(...plots.map((c) => c.y))
    return { canvasTop: Math.round(canvas.top), firstPlotTop: Math.round(top), over }
  })
  console.log(level, w, h, JSON.stringify(r))
  await p.screenshot({ path: `${process.env.OUT ?? '.'}/h975-${level}-${w}.png` })
  await p.close()
}
await b.close()

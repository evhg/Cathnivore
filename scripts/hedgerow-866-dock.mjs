// Plan item 866 probe: l27/l34 round 18 in a sandbox; makes Cath speak a few times and logs her line's box, whether it
// docked, the tower boxes it meets and its overlap with the canvas. SHOTS=<dir> to shoot each. 3D=1 for the 3D field.
import { chromium } from 'playwright'
const url = process.env.URL ?? 'http://localhost:4175'
const shots = process.env.SHOTS
const d3 = process.env.D3 === '1'
const force = process.env.FORCE === '1'
const stars = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [String(i + 1), 3]))
const tips = Object.fromEntries('ambush boss-move bridge build down early hero knock neighbours neighbours-intro pie pie-ready pop post-uncovered rally rally-intro send showdown spec upgrade x5'.split(' ').map((k) => [k, true]))
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [vw, vh, tag] of [[390, 844, 'P'], [1440, 900, 'D']]) for (const level of [27, 34]) {
  const page = await b.newPage({ viewport: { width: vw, height: vh } })
  const q = d3 ? '' : '&2d'
  await page.goto(`${url}/hedgerow/?sandbox=1${q}`)
  await page.evaluate(([s, t, l]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [l]: true }, seen: {}, tips: t })), [stars, tips, level])
  await page.goto(`${url}/hedgerow/?sandbox=1${q}&level=${level}`)
  await page.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90000 })
  await page.addStyleTag({ content: '#intro { display: none !important; }' })
  await page.evaluate((N) => {
    const h = window.hedgerow, g = h.game()
    const path = [...g.level.path, ...(g.level.path2 ?? [])]
    const near = (c, r) => Math.min(...path.map(([pc, pr]) => Math.abs(pc - c) + Math.abs(pr - r)))
    const spots = []
    for (let r = 0; r < g.level.rows; r++) for (let c = 0; c < g.level.cols; c++) spots.push([near(c, r), c, r])
    spots.sort((a, b) => a[0] - b[0] || a[1] - b[1])
    let n = 0
    for (const [, c, r] of spots) { if (n >= N) break; if (h.place(g, g.level.towers[n % g.level.towers.length], c, r).ok) n++ }
    g.wave = Math.min(17, g.level.waves.length - 2)
    h.sendWave(g, true)
  }, Number(process.env.N ?? 12))
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(d3 ? 2500 : 1500)
    await page.evaluate((f) => { document.getElementById('bubble').hidden = true; return window.hedgerow.testBark('combo', f) }, force)
    await page.waitForTimeout(500)
    const r = await page.evaluate(() => {
      const ov = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
      const el = document.getElementById('cath-bark')
      const k = el.getBoundingClientRect(), box = { x: k.left, y: k.top, w: k.width, h: k.height }
      const c = document.getElementById('canvas').getBoundingClientRect()
      const bk = window.hedgerow.bark()
      const towers = bk?.towers ?? []
      return { hidden: el.hidden, dock: el.dataset.dock ?? null, box: Object.values(box).map(Math.round).join(','), fs: getComputedStyle(el.querySelector('p')).fontSize, onTowers: towers.filter((t) => ov(box, t) > 0).length, nTowers: towers.length, onCanvas: Math.round(ov(box, { x: c.left, y: c.top, w: c.width, h: c.height })) }
    })
    console.log(tag, level, d3 ? '3D' : '2D', i, JSON.stringify(r))
    if (shots && i === Number(process.env.AT ?? 0)) await page.screenshot({ path: `${shots}/l${level}-${d3 ? '3d' : '2d'}-${tag}.png` })
  }
  await page.close()
}
await b.close()

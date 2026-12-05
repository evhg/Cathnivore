// E2E 6e460e0e: what stands on the phone field's foot at l34 round 18 (the docked line's row). (preview dist-site :4175)
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage()
const level = Number(process.env.LEVEL ?? 34)
const stars = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [String(i + 1), 3]))
const tips = Object.fromEntries('ambush boss-move bridge build down early hero knock neighbours neighbours-intro pie pie-ready pop post-uncovered rally rally-intro send showdown spec upgrade x5'.split(' ').map((k) => [k, true]))
await p.goto('http://localhost:4175/hedgerow/?sandbox=1&2d')
await p.evaluate(([s, t, l]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [l]: true }, seen: {}, tips: t })), [stars, tips, level])
await p.goto(`http://localhost:4175/hedgerow/?sandbox=1&2d&level=${level}`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 90000 })
await p.addStyleTag({ content: '#intro { display: none !important; }' })
await p.evaluate(() => {
  const h = window.hedgerow, g = h.game()
  const path = [...g.level.path, ...(g.level.path2 ?? [])]
  const near = (c, r) => Math.min(...path.map(([pc, pr]) => Math.abs(pc - c) + Math.abs(pr - r)))
  const spots = []
  for (let r = 0; r < g.level.rows; r++) for (let c = 0; c < g.level.cols; c++) spots.push([near(c, r), c, r])
  spots.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  let n = 0
  for (const [, c, r] of spots) { if (n >= 12) break; if (h.place(g, g.level.towers[n % g.level.towers.length], c, r).ok) n++ }
  g.wave = Math.min(17, g.level.waves.length - 2); h.sendWave(g, true)
})
await p.waitForTimeout(1500)
await p.evaluate(() => { document.getElementById('bubble').hidden = true; return window.hedgerow.testBark('combo', true) })
await p.waitForTimeout(500)
console.log(JSON.stringify(await p.evaluate(() => {
  const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)] }
  const out = { canvas: r(document.getElementById('canvas')), panel: r(document.getElementById('panel')), bark: r(document.getElementById('cath-bark')), towers: window.hedgerow.bark()?.towers?.map(t => [t.x, t.y, t.w, t.h].map(Math.round)) }
  out.counters = [...document.querySelectorAll('.gate-plate, .depot, .depot-board, .depot-rep, .round-rosette, .swarm-badge')].map(e => e.className + ' ' + r(e)).filter(s => !/ 0,0$/.test(s))
  out.labels = window.hedgerow.labels().map(l => l.kind + ' ' + [l.x, l.y, l.w, l.h].map(Math.round))
  return out
})))
await p.screenshot({ path: process.argv[2] ?? 'dock.png' })
await b.close()

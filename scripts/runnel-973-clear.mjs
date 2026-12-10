// Plan item 973: on an upright phone, the HUD, Cath and her tip against the board's tiles, before and after the
// first tap; the board's width; and no scroll.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const measure = (p) => p.evaluate(() => {
  const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round) }
  const tiles = [...document.querySelectorAll('#board polygon.tile')].map(box)
  const f = [Math.min(...tiles.map((t) => t[0])), Math.min(...tiles.map((t) => t[1])), Math.max(...tiles.map((t) => t[2])), Math.max(...tiles.map((t) => t[3]))]
  const parts = {}
  for (const [k, sel] of Object.entries({ hud: '.hud', face: '#host-face', line: '#host-line', host: '.app > .host', cath: '#valley-cath:not([hidden])', bar: '.progress-tag' })) {
    const e = document.querySelector(sel)
    if (!e || !e.getBoundingClientRect().width) continue
    const r = box(e)
    // the deepest overlap with any one tile, px
    let deep = 0
    for (const t of tiles) { const ox = Math.min(r[2], t[2]) - Math.max(r[0], t[0]), oy = Math.min(r[3], t[3]) - Math.max(r[1], t[1]); if (ox > 0 && oy > 0) deep = Math.max(deep, Math.min(ox, oy)) }
    parts[k] = { r, deep, op: getComputedStyle(e).opacity }
  }
  return { frame: f, width: f[2] - f[0], scroll: document.documentElement.scrollHeight - innerHeight, parts }
})
for (const [w, h] of [[390, 844], [375, 667], [412, 915]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
  await p.goto(`${base}/runnel/`)
  await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, climbDone: true, seenHelp: true })))
  await p.goto(`${base}/runnel/`); await p.waitForTimeout(3500)
  console.log(w, h, 'before', JSON.stringify(await measure(p)))
  await p.screenshot({ path: `${process.env.OUT ?? '.'}/runnel-973-${w}-a.png` })
  const c = await p.locator('#board polygon.tile').nth(5).boundingBox()
  await p.mouse.click(c.x + c.width / 2, c.y + c.height / 2); await p.waitForTimeout(1500)
  console.log(w, h, 'after', JSON.stringify(await measure(p)))
  await p.screenshot({ path: `${process.env.OUT ?? '.'}/runnel-973-${w}-b.png` })
  await p.close()
}
await b.close()

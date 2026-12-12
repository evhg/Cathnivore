// Plan item 998 probe: at P (390x844) and D, every overlay box over the board's hexes: for each of the HUD card, the
// progress tag, the host (Cath and her line), the farm signs and the strip, how many of its sample points (every
// 3 px) fall inside a tile polygon; and the hexes' box.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [s, o] of [['P', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }], ['D', { viewport: { width: 1440, height: 900 } }]]) {
  const p = await b.newPage(o)
  await p.goto(`${base}/runnel/`)
  await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, climbDone: true, seenHelp: true })))
  await p.goto(`${base}/runnel/`)
  await p.waitForTimeout(2500)
  if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}-${s}.png` })
  console.log(s, JSON.stringify(await p.evaluate(() => {
    const tiles = [...document.querySelectorAll('#board polygon.tile')]
    const board = document.getElementById('board')
    const pt = board.createSVGPoint()
    const inTile = (x, y) => tiles.some((t) => { pt.x = x; pt.y = y; return t.isPointInFill(pt.matrixTransform(t.getScreenCTM().inverse())) })
    const out = {}
    for (const sel of ['.hud', '.progress-tag', '.host', '#host-face', '.host-line', '.farm-sign', '.win-strip:not([hidden])', '#valley-cath:not([hidden])']) {
      for (const [i, e] of [...document.querySelectorAll(sel)].entries()) {
        const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden') continue
        let n = 0
        for (let y = r.top; y < r.bottom; y += 3) for (let x = r.left; x < r.right; x += 3) if (inTile(x, y)) n++
        out[`${sel}#${i}`] = { box: [r.left, r.top, r.right, r.bottom].map(Math.round), onHex: n }
      }
    }
    const bb = tiles.map((t) => t.getBoundingClientRect())
    out.hexes = [Math.min(...bb.map((r) => r.left)), Math.min(...bb.map((r) => r.top)), Math.max(...bb.map((r) => r.right)), Math.max(...bb.map((r) => r.bottom))].map(Math.round)
    return out
  }), null, 0))
  await p.close()
}
await b.close()

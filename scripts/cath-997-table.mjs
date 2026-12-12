// Plan item 997: the phone game screen's chrome bands around the board (390x844, Quick Game, seed 7).
// Usage: node scripts/cath-997-table.mjs <out.png> [w] [h] [seed]   (preview on :4173)
import { chromium } from 'playwright'
const [out, w = 390, h = 844, seed = '7'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const mob = +w < 600
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, hasTouch: mob, isMobile: mob })
await p.goto(`http://localhost:4173/cathnivore/?e2eHandFan=1&seed=${seed}`)
await p.getByText('Quick Game').click()
await p.getByRole('button', { name: 'Start' }).click()
if (!mob) await p.mouse.move(2, 2)
await p.locator('.game').waitFor(); await p.waitForTimeout(3000)
await p.screenshot({ path: out })
const info = await p.evaluate(() => {
  const box = (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom].map(Math.round) }
  const res = {}
  const hexes = [...document.querySelectorAll('.map polygon, svg .hex, [data-region] polygon')]
  if (hexes.length) {
    const bs = hexes.map((e) => e.getBoundingClientRect())
    res.hexes = [Math.min(...bs.map((r) => r.x)), Math.min(...bs.map((r) => r.y)), Math.max(...bs.map((r) => r.right)), Math.max(...bs.map((r) => r.bottom))].map(Math.round)
  }
  // every visible element whose own box is a chrome-ish block: list top-level children of .game
  const g = document.querySelector('.game')
  const walk = (el, d) => { if (d > 3) return; for (const c of el.children) { const r = c.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue; const cs = getComputedStyle(c); if (cs.display === 'none' || cs.visibility === 'hidden') continue; res[`${'  '.repeat(d)}${c.tagName.toLowerCase()}.${String(c.className?.baseVal ?? c.className).split(' ').slice(0, 3).join('.')}`] = box(c); walk(c, d + 1) } }
  walk(g, 0)
  return res
})
for (const [k, v] of Object.entries(info)) console.log(k.padEnd(70), JSON.stringify(v))
await b.close()

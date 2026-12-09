// Plan item 921: where Bea stands on the solved board (runner and waiting), her size, and the hexes she meets, at P
// and D. Usage: BASE=http://localhost:4175 [OUT=dir] node scripts/runnel-921-bea.mjs
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4175'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [s, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]]) {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: 2, isMobile: s === 'P', hasTouch: s === 'P' })
  await p.goto(`${base}/runnel/?shotwin&nohelp`); await p.waitForTimeout(5000)
  const r = await p.evaluate(() => {
    const box = (e) => { const q = e.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)] }
    const bea = [...document.querySelectorAll('.bea-runner, .bea-waiting')].filter((e) => e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none')
    const hexes = [...document.querySelectorAll('#board .tiles > g.cell')].map((g) => g.getBoundingClientRect())
    return bea.map((e) => {
      const q = e.getBoundingClientRect()
      const meets = hexes.filter((h) => q.left < h.right - 6 && q.right > h.left + 6 && q.top < h.bottom - 6 && q.bottom > h.top + 6).length
      // her drawn figure (head, hair, body, arms) against the hex tiles' own shapes: sample a grid over each part and
      // ask what lies under it (a tile cell under her drawing = on the board)
      let onHex = 0
      for (const part of e.querySelectorAll('.ga-skin, .ga-hair, .ga-cardi, .ga-dress')) {
        const r = part.getBoundingClientRect()
        for (let x = r.left + 1; x < r.right; x += 3) for (let y = r.top + 1; y < r.bottom; y += 3)
          if (document.elementsFromPoint(x, y).some((el) => el.closest?.('#board .tiles > g.cell .tile') || el.matches?.('#board .tiles > g.cell .tile'))) onHex++
      }
      const head = e.querySelector('.ga-skin:not(:only-child)')
      return { cls: e.className, box: box(e), h: Math.round(q.height), meets, onHex }
    })
  })
  console.log(s, JSON.stringify(r))
  if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/bea-${s}.png` })
  await p.close()
}
await b.close()

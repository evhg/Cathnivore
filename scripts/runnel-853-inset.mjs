// Plan item 853: how far the board's outermost hexes sit inside the board's frame (and the screen) on a phone.
// Usage: node scripts/runnel-853-inset.mjs [outdir]   (needs a dist-site preview on :4175, or SITE_URL)
import { chromium } from 'playwright'
const base = process.env.SITE_URL ?? 'http://localhost:4175'
const out = process.argv[2]
const b = await chromium.launch()
for (const [w, h] of [[390, 844], [360, 780], [1440, 900]]) {
  for (const scheme of ['light', 'dark']) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: scheme })
    await p.clock.setFixedTime(new Date('2026-11-17T10:00:00Z'))
    await p.goto(`${base}/runnel/?nohelp`)
    await p.locator('.tiles > g.cell').first().waitFor()
    await p.waitForTimeout(1200)
    const r = await p.evaluate(() => {
      // every drawn part of the tiles (rims, thickness, shadow), each widened by half its stroke
      const cells = [...document.querySelectorAll('#board .tiles > g.cell :is(.tile, .tile-side)')].map((t) => {
        const r = t.getBoundingClientRect()
        const sw = (parseFloat(getComputedStyle(t).strokeWidth) || 0) * (t.getScreenCTM?.()?.a ?? 1) / 2
        return { left: r.left - sw, right: r.right + sw, top: r.top - sw, bottom: r.bottom + sw, w: r.width }
      }).filter((r) => r.w > 0)
      const box = { l: Math.min(...cells.map((c) => c.left)), r: Math.max(...cells.map((c) => c.right)), t: Math.min(...cells.map((c) => c.top)), b: Math.max(...cells.map((c) => c.bottom)) }
      // the frame: the nearest ancestor of the board with a visible border, background or shadow
      const board = document.querySelector('#board')
      const chain = []
      for (let a = board; a && a !== document.body; a = a.parentElement) {
        const r = a.getBoundingClientRect()
        chain.push(`${a.id || a.className?.baseVal || a.className} ${Math.round(r.left)}-${Math.round(r.right)}`)
      }
      const fr = board.getBoundingClientRect()
      return { inset: [box.l - fr.left, fr.right - box.r].map((v) => Math.round(v * 10) / 10), hexes: [box.l, box.r, box.t, box.b].map((v) => Math.round(v * 10) / 10), vw: innerWidth, chain: chain.slice(0, 5) }
    })
    console.log(w, h, scheme, JSON.stringify(r))
    if (out) await p.screenshot({ path: `${out}/runnel-${w}-${scheme}.png` })
    await p.close()
  }
}
await b.close()

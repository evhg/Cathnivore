// Plan item 997: Pell's phone chip against the board at five phone sizes: labels it meets, chip points on a hex, the hexes' box (preview on :4173).
import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[390, 844], [375, 667], [360, 780], [430, 932], [320, 568]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })
  await p.goto(`http://localhost:4173/cathnivore/?seed=7`)
  await p.getByText('Quick Game').click(); await p.getByRole('button', { name: 'Start' }).click()
  await p.locator('.game').waitFor(); await p.waitForTimeout(2000)
  console.log(w, h, await p.evaluate(() => {
    const rect = (e) => e.getBoundingClientRect()
    const ours = [...document.querySelectorAll('.papers-placard-bust, .papers-placard-name, .papers-placard-slots')].map(rect)
    const meets = []
    for (const e of document.querySelectorAll('.region-plaque, .region-status, .event-ticket, .map-key')) {
      const r = rect(e); if (r.width < 1) continue
      for (const [k, o] of ours.entries()) if (o.left < r.right && r.left < o.right && o.top < r.bottom && r.top < o.bottom) meets.push(`${k} ${[o.left, o.top, o.right, o.bottom].map(Math.round)} vs ${[r.left, r.top, r.right, r.bottom].map(Math.round)} ${e.getAttribute("class")}`)
    }
    const chip = rect(document.querySelector('[data-intent-placard]'))
    const polys = [...document.querySelectorAll('.region-hex polygon')].filter((p) => p.getBoundingClientRect().height > 0)
    let hex = 0
    for (let x = chip.left + 1; x < chip.right - 1; x += 3) for (let y = chip.top + 1; y < chip.bottom - 1; y += 3) for (const p of polys) if (p.isPointInFill(new DOMPoint(x, y).matrixTransform(p.getScreenCTM().inverse()))) hex++
    const hb = polys.map(rect)
    return JSON.stringify({ meets, hex, hexBox: [Math.min(...hb.map((r) => r.left)), Math.min(...hb.map((r) => r.top)), Math.max(...hb.map((r) => r.right)), Math.max(...hb.map((r) => r.bottom))].map(Math.round) })
  }))
  await p.close()
}
await b.close()

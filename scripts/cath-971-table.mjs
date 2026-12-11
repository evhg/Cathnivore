// Plan item 971: the desktop game at 1440x900 and 1280x800: which table objects (hand cards, the plan memo, Pell's and
// Hollowell's portraits, the producers) overlap a region hex, and the board's width.
//   SHIFT=0px (optional, the board's shift) node scripts/cath-971-table.mjs http://localhost:4191 <out-dir> <tag>
import { chromium } from '@playwright/test'
const [base, out, tag] = [process.argv[2], process.argv[3], process.argv[4]]
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [n, w, h] of [['D', 1440, 900], ['D2', 1280, 800]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage()
  // a fixed deal: Math.random seeded (the Setup rolls the seed), so before and after are the same table
  await p.addInitScript(() => { let a = 971; Math.random = () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296) })
  await p.goto(base + '/?e2eHandFan=1')
  if (process.env.CSS) await p.addStyleTag({ content: process.env.CSS })
  if (process.env.SHIFT) await p.addStyleTag({ content: `svg.map { --board-shift: ${process.env.SHIFT} !important }` })
  await p.getByText('Quick Game').click()
  await p.getByRole('button', { name: 'Start' }).click()
  await p.mouse.move(2, 2)
  await p.waitForTimeout(2500)
  const m = await p.evaluate(() => {
    const r = (e) => { const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height } }
    // a table object 'sits on' a hex when a point of its box (8 px grid) has a region hex under it
    const sels = { card: '.table-hand .action-item', memo: '.table-head .plan-strip', rival: '.table-head .rival', producer: '.table-producer', papers: '.papers-stack, .table-papers' }
    const hits = {}
    for (const [k, s] of Object.entries(sels)) {
      for (const e of document.querySelectorAll(s)) {
        const q = r(e); if (q.w < 10 || q.h < 10) continue
        let n = 0
        for (let x = q.x + 2; x < q.x + q.w - 2; x += 8) for (let y = q.y + 2; y < q.y + q.h - 2; y += 8) {
          if (document.elementsFromPoint(x, y).some((el) => el.closest?.('.region-hex') && !e.contains(el))) n++
        }
        if (n) (hits[k] ??= []).push([Math.round(q.x), Math.round(q.y), Math.round(q.w), Math.round(q.h), n])
      }
    }
    const hx = [...document.querySelectorAll('svg.map .region-hex')].map(r)
    const board = hx.length ? [Math.round(Math.min(...hx.map((q) => q.x))), Math.round(Math.min(...hx.map((q) => q.y))), Math.round(Math.max(...hx.map((q) => q.x + q.w))), Math.round(Math.max(...hx.map((q) => q.y + q.h)))] : null
    return { board, boardW: board && board[2] - board[0], map: r(document.querySelector('svg.map')), hits }
  })
  console.log(n, JSON.stringify(m))
  await p.screenshot({ path: `${out}/${tag}-${n}.png` })
}
await b.close()

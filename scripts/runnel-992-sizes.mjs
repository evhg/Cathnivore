// Plan item 992 probe: on a solved board (?shotwin) at P and D, Bea's figures' boxes, every Cath shown (her box and
// holder), the board's box and the result strip's, and how much of the board the strip covers.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [s, o] of [['P', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }], ['D', { viewport: { width: 1440, height: 900 } }]]) {
  const p = await b.newPage(o)
  await p.goto(`${base}/runnel/?shotwin&nohelp`)
  await p.waitForTimeout(Number(process.env.WAIT ?? 5000))
  if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}-${s}.png` })
  console.log(s, JSON.stringify(await p.evaluate(() => {
    const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return b.width ? [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)] : null }
    const shown = (e) => { const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.05 && e.getBoundingClientRect().width > 4 && !e.closest('[hidden]') }
    const board = document.querySelector('#board .tiles')?.getBoundingClientRect()
    const strip = document.getElementById('win-strip')
    const sb = strip && !strip.hidden ? strip.getBoundingClientRect() : null
    const cover = board && sb ? Math.max(0, Math.min(board.bottom, sb.bottom) - Math.max(board.top, sb.top)) * Math.max(0, Math.min(board.right, sb.right) - Math.max(board.left, sb.left)) / (board.width * board.height) : 0
    return {
      bea: [...document.querySelectorAll('.bea-waiting, .bea-runner')].filter(shown).map((e) => [e.className, r(e)]),
      cath: [...document.querySelectorAll('svg.cath, svg[class*="cath"], img[class*="cath"]')].filter(shown).map((e) => [e.parentElement?.id || e.parentElement?.className, r(e)]),
      board: r(document.querySelector('#board .tiles')), strip: sb && r(strip), cover: +cover.toFixed(3),
    }
  })))
  await p.close()
}
await b.close()

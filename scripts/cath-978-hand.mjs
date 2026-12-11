// Plan item 978: Cathnivore's phone hand after a Quick Game start, 390x844 and 375x667: a shot each and the hand's
// card boxes (title box, face width, gutter). Needs a dist-site preview: BASE (default :4175). OUT for shots.
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4175'
const out = process.env.OUT ?? '.'
const tag = process.env.TAG ?? 'x'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[390, 844], [375, 667]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
  const p = await ctx.newPage()
  await p.goto(`${base}/cathnivore/?e2eHandFan=1`); await p.waitForTimeout(1500)
  await p.getByText('Quick Game').click(); await p.waitForTimeout(800)
  await p.getByRole('button', { name: 'Start' }).click(); await p.waitForTimeout(Number(process.env.WAIT ?? 2500))
  await p.screenshot({ path: `${out}/${tag}-hand-${w}x${h}.png` })
  const m = await p.evaluate(() => {
    const row = document.querySelector('.actions')
    const board = document.querySelector('.map-wrap, .board, svg.map')
    const cards = [...document.querySelectorAll('.actions > .action-item')].map((c) => {
      const r = c.getBoundingClientRect()
      const t = c.querySelector('.action-label')?.getBoundingClientRect()
      return { x: Math.round(r.left), r: Math.round(r.right), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), title: t && Math.round(t.width), text: c.querySelector('.action-label')?.textContent?.slice(0, 30) }
    })
    return { row: row && row.getBoundingClientRect().toJSON(), board: board && Math.round(board.getBoundingClientRect().height), pager: !document.querySelector('.hand-count')?.hidden, cards }
  })
  console.log(w, h, JSON.stringify(m))
  await ctx.close()
}
await b.close()

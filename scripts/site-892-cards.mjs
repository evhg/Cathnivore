// Plan item 892 probe: /games/ cards at P and D, each card's box and its Cath's, shot. OUT=dir (preview on :4175).
import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [n, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]]) {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: 1 })
  await p.goto('http://localhost:4175/games/')
  await p.waitForTimeout(2500)
  const boxes = await p.evaluate(() => [...document.querySelectorAll('.hero-game')].map((g) => { const c = g.querySelector('.hero-game-cath')?.getBoundingClientRect(), a = g.getBoundingClientRect(); return { g: g.className, card: [a.x, a.y, a.width, a.height].map(Math.round), cath: c && [c.x, c.y, c.width, c.height].map(Math.round) } }))
  console.log(n, JSON.stringify(boxes))
  await p.screenshot({ path: `${process.env.OUT}/games-${n}.png`, fullPage: n === 'P' })
  await p.close()
}
await b.close()

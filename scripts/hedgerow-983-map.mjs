// Plan item 983: Hedgerow's act map on an upright phone: the stops in view above the briefing card (each coin's box),
// each name's gap to its coin, and Cath's pin; CSS may be injected (CSS env) to try a layout. Shots to OUT.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[390, 844], [375, 667]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
  await p.evaluate(() => { const s = {}; for (let i = 1; i <= 30; i++) s[i] = 3; localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: {}, seen: {}, tips: { all: true } })) })
  await p.goto(`${base}/hedgerow/?2d`); await p.waitForTimeout(3500)
  if (process.env.CSS) { await p.addStyleTag({ content: process.env.CSS }); await p.waitForTimeout(1500) }
  const r = await p.evaluate(() => {
    const card = document.querySelector('#screen-select .level-card')?.getBoundingClientRect()
    const foot = card ? card.top : innerHeight
    const act = document.querySelector('li.act-has-card') ?? document.querySelector('#screen-select li.act')
    const coins = [...(act?.querySelectorAll('.stop .level-num') ?? [])].map((e) => e.getBoundingClientRect())
    const seen = coins.filter((c) => c.top >= 0 && c.bottom <= foot).length
    const gaps = [...(act?.querySelectorAll('.stop') ?? [])].map((s) => {
      const c = s.querySelector('.level-num')?.getBoundingClientRect(), n = s.querySelector('.level-name')?.getBoundingClientRect()
      if (!c || !n || !n.width) return null
      const dx = Math.max(0, n.left - c.right, c.left - n.right), dy = Math.max(0, n.top - c.bottom, c.top - n.bottom)
      return Math.round(Math.hypot(dx, dy))
    })
    const pin = document.querySelector('#screen-select .you')?.getBoundingClientRect()
    return { foot: Math.round(foot), seen, coin: coins[0] && Math.round(coins[0].width), steps: coins.slice(1, 6).map((c, i) => Math.round(c.top - coins[i].top)), gaps, pin: pin && [pin.left, pin.right].map(Math.round) }
  })
  console.log(w, h, JSON.stringify(r))
  await p.screenshot({ path: `${process.env.OUT ?? '.'}/map983-${process.env.TAG ?? 'x'}-${w}.png` })
  await p.close()
}
await b.close()

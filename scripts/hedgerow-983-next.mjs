// Plan item 983: where the map opens on an upright phone with N levels won: the next stop's coin (its top, against
// the screen and the docked card), so the current level should sit in the top third of the map's view.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const won of (process.env.WON ?? '30,32,34,36,38').split(',').map(Number)) for (const [w, h] of [[390, 844], [375, 667]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
  await p.evaluate((n) => { const s = {}; for (let i = 1; i <= n; i++) s[i] = 3; localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: {}, seen: {}, tips: { all: true } })) }, won)
  await p.goto(`${base}/hedgerow/?2d`); await p.waitForTimeout(3500)
  const r = await p.evaluate(() => {
    const next = document.querySelector('button.node.next .level-num')?.getBoundingClientRect()
    const card = document.querySelector('#screen-select .level-card')?.getBoundingClientRect()
    const top = document.querySelector('#screen-select .levels')?.getBoundingClientRect()
    return next && { next: [Math.round(next.top), Math.round(next.bottom)], card: card && Math.round(card.top), view: [Math.max(0, Math.round(top?.top ?? 0)), card ? Math.round(card.top) : innerHeight] }
  })
  console.log(won, w, h, JSON.stringify(r))
  if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/next-${won}-${w}.png` })
  await p.close()
}
await b.close()

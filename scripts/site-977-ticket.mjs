// Plan item 977 lines 3-4: /games/ at D: the Cathnivore poster's status tag against Cath, and the List's mugshot slots.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[1440, 900], [1280, 800], [1100, 760]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.addInitScript(() => { try { localStorage.setItem('nightshift:v1', '{}') } catch {} })
  await p.goto(`${base}/games/`); await p.waitForTimeout(4000)
  const r = await p.evaluate(() => {
    const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round) }
    const card = document.querySelector('.hero-game-cathnivore')
    const imgs = [...(card?.querySelectorAll('img, svg, picture, [class*=cath]') ?? [])].map((e) => [String(e.getAttribute('class') ?? e.tagName).slice(0, 30), box(e)])
    return { card: box(card), status: box(card?.querySelector('.hero-game-status')), statusText: card?.querySelector('.hero-game-status')?.textContent, clipped: (() => { const e = card?.querySelector('.hero-game-status'); return e ? e.scrollWidth - e.clientWidth : null })(), hand: box(card?.querySelector('[class*=basket], [class*=arm]')), parts: imgs.slice(0, 10) }
  })
  console.log(w, JSON.stringify(r))
  await p.screenshot({ path: `${process.env.OUT ?? '.'}/games-977-${w}.png` })
  await p.close()
}
await b.close()

// Plan item 976: at D the shop's packets: each card's width, its text sizes, and whether the role chip or the price
// meets the art's box; and where the round panel stands.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[1440, 900], [1280, 800]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.goto(`${base}/hedgerow/?2d`)
  await p.evaluate(() => { const stars = {}; for (let i = 1; i < 27; i++) stars[i] = 3; localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { 27: true }, seen: {}, tips: { all: true } })) })
  await p.goto(`${base}/hedgerow/?2d&sandbox=1&level=27`); await p.waitForFunction(() => document.querySelectorAll(".tray-tower").length > 0, null, { timeout: 30000 }); await p.waitForTimeout(1500)
  const r = await p.evaluate(() => {
    const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round) }
    const meets = (a, c) => !!a && !!c && a[0] < c[2] && c[0] < a[2] && a[1] < c[3] && c[1] < a[3]
    const cards = [...document.querySelectorAll('.tray-tower')].map((t) => {
      const art = box(t.querySelector('img, svg:not(.tray-role svg)'))
      const role = box(t.querySelector('.tray-role'))
      const cost = box(t.querySelector('.build-cost'))
      const fonts = [...t.querySelectorAll('*')].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize))
      return { k: t.dataset.kind, w: Math.round(t.getBoundingClientRect().width), minFont: Math.min(...fonts), roleOnArt: meets(role, art), costOnArt: meets(cost, art) }
    })
    return { cards, round: box(document.querySelector('.round-panel, .wave-panel, #round-card, .panel .round')) }
  })
  console.log(w, JSON.stringify(r))
  await p.screenshot({ path: `${process.env.OUT ?? '.'}/hedge-976-${w}.png` })
  await p.close()
}
await b.close()

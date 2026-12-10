// Plan item 967 probe: the phone campaign's chapter deck (dist/ on :4173): card and art sizes, the next card's peek,
// Start's foot, page scroll; shoots the screen. node scripts/cath-967-deck.mjs <out.png> [w h] [dark]
import { chromium } from 'playwright'
const [out, w = 390, h = 844, dark] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: true, isMobile: true, colorScheme: dark ? 'dark' : 'light' })
await p.goto('http://localhost:4173/cathnivore/'); await p.waitForTimeout(1200)
await p.getByText('Campaign', { exact: false }).first().click()
await p.waitForTimeout(1500)
console.log(JSON.stringify(await p.evaluate(() => {
  const r = (e) => { if (!e) return null; const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(Math.round) }
  const list = document.querySelector('.cmp-path')
  const cards = [...document.querySelectorAll('.cmp-path > .cmp-stop')]
  const open = document.querySelector('.cmp-path > .cmp-stop.is-open .cmp-card') ?? cards[0]?.querySelector('.cmp-card')
  const next = cards.map((c) => c.getBoundingClientRect()).find((q) => q.left >= innerWidth - 80 && q.left < innerWidth)
  return { list: r(list), card: r(open), art: r(open?.querySelector('.cmp-vignette')), title: open && getComputedStyle(open.querySelector('.cmp-title')).fontSize, goal: open && getComputedStyle(open.querySelector('.chapter-goal')).fontSize, peek: next ? Math.round(innerWidth - next.left) : 0, cta: r(open?.querySelector('.cmp-cta')), tabs: r(document.querySelector('.cmp-tabs')), scroll: document.scrollingElement.scrollHeight - innerHeight }
})))
await p.screenshot({ path: out })
await b.close()

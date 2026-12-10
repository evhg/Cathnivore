// Plan item 936 probe: the desktop hand's last card against the draw pile (needs dist/ on :4173), at rest and held.
// node scripts/cath-936-pile.mjs [w h]
import { chromium } from 'playwright'
const [w = 1440, h = 900] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: +w, height: +h } })
await p.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], playedAny: true })))
await p.goto('http://localhost:4173/cathnivore/')
await p.getByText('Quick Game').click()
await p.getByRole('button', { name: 'Start' }).click()
await p.locator('.game').waitFor(); await p.mouse.move(5, 5); await p.waitForTimeout(2500)
const read = () => p.evaluate(() => {
  const r = (e) => e && (({ left, right, top }) => ({ l: Math.round(left), r: Math.round(right), t: Math.round(top) }))(e.getBoundingClientRect())
  const cards = [...document.querySelectorAll('.table-hand .action-item')]
  return JSON.stringify({ pile: r(document.querySelector('.hand-later')), last: r(cards.at(-1)), last2: r(cards.at(-2)), hand: r(document.querySelector('.table-hand')) })
})
console.log('rest', await read())
const cards = p.locator('.table-hand .action-item')
await cards.last().hover({ position: { x: 20, y: 60 } }); await p.waitForTimeout(600)
console.log('held last', await read())
await b.close()

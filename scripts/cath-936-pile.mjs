// Plan item 936 probe: the desktop hand's last card against the draw pile (needs dist/ on :4173), at rest and held.
// node scripts/cath-936-pile.mjs [w h] (BASE=http://localhost:4175/cathnivore/ for a dist-site preview; SEEDS=1,2,3 deals those seeds)
import { chromium } from 'playwright'
const [w = 1440, h = 900] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: +w, height: +h } })
await p.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], playedAny: true })))
for (const seed of (process.env.SEEDS ?? '').split(',')) {
await p.goto(process.env.BASE ?? 'http://localhost:4173/cathnivore/')
await p.getByText('Quick Game').click()
if (seed) {
  await p.locator('input[inputmode="numeric"]').waitFor({ state: 'attached' })
  const adv = p.getByRole('button', { name: 'Advanced' })
  if ((await adv.isVisible()) && (await adv.getAttribute('aria-expanded')) !== 'true') await adv.click()
  await p.locator('input[inputmode="numeric"]').fill(seed)
}
await p.getByRole('button', { name: 'Start' }).click()
await p.locator('.game').waitFor(); await p.mouse.move(5, 5); await p.waitForTimeout(2500)
console.log('seed', seed || 'random')
const read = () => p.evaluate(() => {
  const r = (e) => e && (({ left, right, top }) => ({ l: Math.round(left), r: Math.round(right), t: Math.round(top) }))(e.getBoundingClientRect())
  const cards = [...document.querySelectorAll('.table-hand .action-item')]
  return JSON.stringify({ pile: r(document.querySelector('.hand-later')), last: r(cards.at(-1)), last2: r(cards.at(-2)), hand: r(document.querySelector('.table-hand')) })
})
console.log('rest', await read())
const cards = p.locator('.table-hand .action-item')
await cards.last().hover({ position: { x: 20, y: 60 } }); await p.waitForTimeout(600)
console.log('held last', await read())
}
await b.close()

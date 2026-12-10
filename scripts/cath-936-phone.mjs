// Plan item 936 probe (phone Invest/Scheme lines): a Quick Game's first turn at W x H, seed S (needs dist/ on :4173);
// for each tray card with an ability line, prints its lines, font sizes and overflow, and shoots the card at 3x.
// node scripts/cath-936-phone.mjs <out.png> [w h seed]
import { chromium } from 'playwright'
const [out, w = 390, h = 844, seed = '7'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 3, hasTouch: true, isMobile: true })
await p.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], playedAny: true })))
await p.goto(`http://localhost:4173/cathnivore/?seed=${seed}`)
await p.getByText('Quick Game').click()
await p.getByRole('button', { name: 'Start' }).click()
await p.locator('.game').waitFor(); await p.waitForTimeout(3000)
const cards = p.locator('.action-tray .action-item:has(.action-effect-ability)')
const n = await cards.count()
console.log('cards with an ability line:', n)
for (let k = 0; k < n; k++) {
  const c = cards.nth(k)
  await c.evaluate((e) => e.scrollIntoView({ inline: 'center', block: 'nearest' })); await p.waitForTimeout(600)
  const m = await c.evaluate((c) => {
    const f = c.querySelector(':scope > button:first-child')
    const g = c.querySelector('.action-effect-ability')
    const fr = f.getBoundingClientRect(), gr = g.getBoundingClientRect()
    const vis = (e) => e && e.getClientRects().length && getComputedStyle(e).display !== 'none'
    return { name: c.querySelector('.action-name')?.innerText.replace(/\n/g, ' '), gist: vis(g) ? g.textContent : '(hidden)', fs: getComputedStyle(g).fontSize, over: f.scrollHeight - f.clientHeight, gistBottomGap: Math.round(fr.bottom - gr.bottom), box: [fr.x, fr.y, fr.width, fr.height].map(Math.round) }
  })
  console.log(JSON.stringify(m))
  await c.screenshot({ path: out.replace('.png', `-${k}.png`) })
}
await b.close()

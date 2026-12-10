// Plan item 936 probe: phone tray cards whose text runs past the card's foot, over several seeds (needs dist/ on :4173).
// node scripts/cath-936-spill.mjs [w h seeds...]
import { chromium } from 'playwright'
const [w = 360, h = 780, ...seeds] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const seed of seeds.length ? seeds : ['1', '2', '3', '4', '5', '6', '7']) {
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  await p.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], playedAny: true })))
  await p.goto(`http://localhost:4173/cathnivore/?seed=${seed}`)
  await p.getByText('Quick Game').click()
  await p.getByRole('button', { name: 'Start' }).click()
  await p.locator('.game').waitFor(); await p.waitForTimeout(2500)
  const items = p.locator('.action-tray .actions > .action-item')
  for (let k = 0, n = await items.count(); k < n; k++) {
    const c = items.nth(k)
    await c.evaluate((e) => e.scrollIntoView({ inline: 'center', block: 'nearest' })); await p.waitForTimeout(250)
    const m = await c.evaluate((it) => {
      const f = it.querySelector(':scope > button:first-child'); if (!f || f.disabled) return null
      const fr = f.getBoundingClientRect()
      const lows = [...f.querySelectorAll('.action-label *')].filter((e) => e.getClientRects().length && !e.children.length && e.textContent.trim()).map((e) => ({ t: e.textContent.trim().slice(0, 24), past: Math.round(e.getBoundingClientRect().bottom - fr.bottom + 4) })).filter((x) => x.past > 0)
      return { name: f.getAttribute('aria-label')?.slice(0, 40), tight: f.hasAttribute('data-tight'), terse: f.hasAttribute('data-terse'), long: f.hasAttribute('data-long'), fan: it.parentElement.hasAttribute('data-fan'), h: Math.round(fr.height), lows }
    })
    if (m && m.lows.length) { console.log(seed, k, JSON.stringify(m)); await c.screenshot({ path: `${process.env.OUT ?? '/tmp'}/spill-${w}-${seed}-${k}.png` }) }
  }
  await p.close()
}
await b.close()

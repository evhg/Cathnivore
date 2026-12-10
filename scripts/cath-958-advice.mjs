// Plan item 958 probe (Cath's advice drawn on the table): a Quick Game's first turn at W x H, seed S (needs dist/ on
// :4173); shoots the table and prints her line, the suggested card, her ringed region and the arrow's ends.
// node scripts/cath-958-advice.mjs <out.png> [w h seed]   (DARK=1 for dark, REDUCED=1 for reduced motion)
import { chromium } from 'playwright'
const [out, w = 1440, h = 900, seed = '13'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const touch = +w < 700
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch, colorScheme: process.env.DARK ? 'dark' : 'light', reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference' })
await p.goto(`http://localhost:4173/cathnivore/${process.env.TALKFADE ? '?talkfade' : ''}`)
await p.getByText('Quick Game').click()
await p.locator('input[inputmode="numeric"]').waitFor({ state: 'attached' })
const adv = p.getByRole('button', { name: 'Advanced' })
if ((await adv.isVisible()) && (await adv.getAttribute('aria-expanded')) !== 'true') await adv.click()
await p.locator('input[inputmode="numeric"]').fill(String(seed))
await p.getByRole('button', { name: 'Start' }).click()
await p.locator('.game').waitFor(); await p.mouse.move(2, 2); await p.waitForTimeout(+(process.env.WAIT ?? 2500))
const info = await p.evaluate(() => {
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round) }
  const card = document.querySelector('[data-hand-card][data-suggested]')
  return {
    line: document.querySelector('[data-testid="suggest-line"]')?.textContent?.trim() ?? null,
    card: card?.textContent?.trim().slice(0, 40) ?? null, cardBox: r(card),
    region: document.querySelector('[data-cath-pick]')?.getAttribute('data-cath-pick') ?? null,
    ring: r(document.querySelector('.cath-pick-ring')),
    arrow: r(document.querySelector('.cath-arrow path')),
    arrowEnds: document.querySelector('.cath-arrow')?.dataset.ends ?? null,
  }
})
console.log(JSON.stringify(info))
await p.screenshot({ path: out })
if (process.env.TALKFADE) {
  // a table-first phone: her line has folded; a tap on her brings back her tip
  await p.locator('.cath-dock-btn').tap(); await p.waitForTimeout(600)
  console.log('tapped', await p.locator('.cath-dock-line').first().textContent())
  await p.screenshot({ path: out.replace('.png', '-tip.png') })
}
if (process.env.HOVER) {
  const line = p.locator('[data-testid="suggest-line"]').first()
  if (await line.isVisible()) {
    if (touch) await line.tap(); else await line.hover()
    await p.waitForTimeout(800)
    console.log('preview', JSON.stringify(await p.evaluate(() => ({ ghosts: document.querySelectorAll('.map .ghost-piece').length, deltas: [...document.querySelectorAll('[data-delta]')].map((e) => e.getAttribute('data-delta')).filter((d) => d && d !== '0') }))))
    await p.screenshot({ path: out.replace('.png', '-hover.png') })
  }
}
await b.close()

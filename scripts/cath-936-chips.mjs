// Plan item 936 probe: the phone tray's cost/gain chips at W x H (needs dist/ on :4173): each chip's glyph and number sizes.
// node scripts/cath-936-chips.mjs <out.png> [w h seed]
import { chromium } from 'playwright'
const [out, w = 390, h = 844, seed = '7'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const ph = +w < 600
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: ph ? 3 : 1, hasTouch: ph, isMobile: ph })
await p.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], playedAny: true })))
await p.goto(`http://localhost:4173/cathnivore/?seed=${seed}`)
await p.getByText('Quick Game').click()
await p.getByRole('button', { name: 'Start' }).click()
await p.locator('.game').waitFor(); await p.waitForTimeout(3000)
const r = await p.evaluate(() => [...document.querySelectorAll('.action-tray .action-cost, .action-tray .action-gain')].filter((c) => c.getClientRects().length).map((c) => {
  const R = (e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}` }
  return { cls: c.className, html: c.outerHTML.slice(0, 300), box: R(c), glyphs: [...c.querySelectorAll('svg, img')].map(R), fs: getComputedStyle(c).fontSize, nums: [...c.querySelectorAll('*')].filter((e) => /\d/.test(e.textContent) && !e.children.length).map((e) => getComputedStyle(e).fontSize) }
}))
console.log(JSON.stringify(r, null, 1))
await p.locator('.action-tray').screenshot({ path: out })
if (process.env.CARDS) {
  const items = p.locator('.action-tray .actions > .action-item')
  for (let k = 0, n = await items.count(); k < n; k++) {
    const c = items.nth(k)
    await c.evaluate((e) => e.scrollIntoView({ inline: 'center', block: 'nearest' })); await p.waitForTimeout(500)
    const o = await c.evaluate((it) => { const ch = it.querySelector('.action-cost'), l = it.querySelector('.action-label'), t = it.querySelector('.tooltip-info'); if (!ch) return null; const a = ch.getBoundingClientRect(), b = l?.querySelector('.action-name')?.getBoundingClientRect(), i = t?.getBoundingClientRect(); const hit = (x, y) => x && y && x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom; return { chipOverName: hit(a, b), chipOverI: hit(a, i) } })
    console.log(k, JSON.stringify(o))
    await c.screenshot({ path: out.replace('.png', `-c${k}.png`) })
  }
}
await b.close()
// (second pass) each tray card alone: CARDS=1 node scripts/cath-936-chips.mjs <out.png> [w h seed]

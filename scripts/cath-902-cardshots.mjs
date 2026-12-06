// Plan item 902 probe: shoot each phone hand card on its own (2x) and list which wear the event tag.
// node scripts/cath-902-cardshots.mjs <base> <outPrefix> [width height seeds...]
import { chromium } from '@playwright/test'
const [base, out, w = '360', h = '780', ...seeds] = process.argv.slice(2)
const b = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const seed of seeds.length ? seeds : ['4', '13']) {
  const ctx = await b.newContext({ viewport: { width: +w, height: +h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
  const p = await ctx.newPage()
  await p.goto(`${base}/`)
  await p.getByText('Quick Game').click()
  await p.locator('input[inputmode="numeric"]').waitFor({ state: 'attached' })
  const adv = p.getByRole('button', { name: 'Advanced' })
  if (await adv.isVisible()) await adv.click()
  await p.locator('input[inputmode="numeric"]').fill(seed)
  await p.getByRole('button', { name: 'Start' }).click()
  await p.waitForTimeout(2500)
  const cards = p.locator('.action-tray .actions > .action-item')
  const n = await cards.count()
  for (let i = 0; i < n; i++) {
    const c = cards.nth(i)
    if (!(await c.locator('svg.action-art[data-scene]').count())) continue
    await c.scrollIntoViewIfNeeded()
    await p.waitForTimeout(300)
    const info = await c.evaluate((e) => ({ name: e.querySelector('.action-label')?.textContent?.trim().slice(0, 26), tag: !!e.querySelector('[data-event-tag]'), cost: (() => { const r = e.querySelector('.action-cost')?.getBoundingClientRect(); return r ? [Math.round(r.width), Math.round(r.height)] : null })() }))
    console.log(seed, i, JSON.stringify(info))
    await c.screenshot({ path: `${out}-s${seed}-${i}.png` })
  }
  await ctx.close()
}
await b.close()

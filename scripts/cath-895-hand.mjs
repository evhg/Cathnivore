// Plan item 895 probe: the phone's hand. Starts a Quick Game at 390x844 and 360x780, measures every hand card (rect,
// face down or not), the row's count/stub, and shoots the rest state and each card tapped in turn.
// node scripts/cath-895-hand.mjs http://localhost:4173 <outdir>/<tag>
import { chromium } from '@playwright/test'
const [base, tag] = [process.argv[2], process.argv[3]]
const b = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
const measure = () => {
  const row = document.querySelector('.action-tray .actions')
  if (!row) return null
  const rb = row.getBoundingClientRect()
  const cards = [...row.querySelectorAll(':scope > .action-item')].map((c) => {
    const r = c.getBoundingClientRect()
    return { name: (c.querySelector('.action-label')?.textContent ?? '').trim().slice(0, 18), x: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height), cut: c.hasAttribute('data-cut-right'), hand: c.hasAttribute('data-hand-card'), later: !!c.closest('.action-head-later') }
  })
  const count = document.querySelector('.hand-count')
  return { row: [Math.round(rb.left), Math.round(rb.top), Math.round(rb.width), Math.round(rb.height)], sw: row.scrollWidth, fan: row.dataset.fan !== undefined, desc: row.getAttribute('aria-description'), count: count?.textContent ?? null, kids: [...row.children].map((c) => c.className.split(' ')[0]).join(','), cards }
}
for (const [w, h] of [[390, 844], [360, 780]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
  const p = await ctx.newPage()
  await p.goto(`${base}/`)
  await p.getByText('Quick Game').click()
  await p.getByRole('button', { name: 'Start' }).click({ timeout: 5000 }).catch(async () => {
    for (let k = 0; k < 4; k++) await p.getByRole('button', { name: /Next|Start/ }).last().click({ timeout: 3000 }).catch(() => {})
  })
  await p.waitForTimeout(3500)
  console.log(w, JSON.stringify(await p.evaluate(measure)))
  await p.screenshot({ path: `${tag}-${w}-rest.png` })
  const n = await p.locator('.action-tray .actions > .action-item[data-hand-card]').count()
  for (let i = 0; i < n; i++) {
    const c = p.locator('.action-tray .actions > .action-item[data-hand-card]').nth(i)
    await c.scrollIntoViewIfNeeded().catch(() => {})
    await p.waitForTimeout(300)
    const box = await c.boundingBox()
    console.log(' card', i, JSON.stringify(box && { x: Math.round(box.x), w: Math.round(box.width) }))
  }
  await p.screenshot({ path: `${tag}-${w}-end.png` })
  await ctx.close()
}
await b.close()

// Plan item 902 probe: the hand cards at P (390, 360) and D: each card's box, its art's box and look (opacity,
// filter), and its title's box against the card's (a clipped title). node scripts/cath-902-cards.mjs <base> <outdir/tag>
import { chromium } from '@playwright/test'
const [base, tag] = [process.argv[2], process.argv[3]]
const b = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
const measure = () => [...document.querySelectorAll('.action-tray .actions > .action-item')].map((c) => {
  const r = c.getBoundingClientRect()
  const art = c.querySelector('svg, img')
  const ar = art?.getBoundingClientRect()
  const lab = c.querySelector('.action-label')
  const lr = lab?.getBoundingClientRect()
  const cs = art && getComputedStyle(art)
  let op = 1
  for (let e = art; e && e !== c; e = e.parentElement) op *= Number(getComputedStyle(e).opacity)
  return {
    name: (lab?.textContent ?? '').trim().slice(0, 26), card: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
    art: ar && [art.tagName, art.getAttribute('class'), Math.round(ar.width), Math.round(ar.height), op.toFixed(2), cs.filter, cs.mixBlendMode],
    label: lr && [Math.round(lr.top - r.top), Math.round(lr.height), lab.scrollHeight, lab.clientHeight, getComputedStyle(lab).fontSize, Math.round(r.bottom - lr.bottom)],
  }
})
for (const [w, h] of [[390, 844], [360, 780], [1440, 900]]) {
  const phone = w < 500
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1 })
  const p = await ctx.newPage()
  await p.goto(`${base}/`)
  await p.getByText('Quick Game').click()
  await p.getByRole('button', { name: 'Start' }).click({ timeout: 5000 }).catch(async () => {
    for (let k = 0; k < 4; k++) await p.getByRole('button', { name: /Next|Start/ }).last().click({ timeout: 3000 }).catch(() => {})
  })
  await p.waitForTimeout(3500)
  for (const c of await p.evaluate(measure)) console.log(w, JSON.stringify(c))
  if (w === 390) console.log(await p.evaluate(() => document.querySelector('.action-tray .actions > .action-item[data-hand-card]')?.outerHTML.slice(0, 1800)))
  await p.screenshot({ path: `${tag}-${w}.png` })
  await ctx.close()
}
await b.close()

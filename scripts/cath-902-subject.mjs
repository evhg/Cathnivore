// Plan item 902 probe: on a phone hand card, the share of the scene's subject (the art's drawing after its land wash)
// left uncovered by the price chip, the 'i', the seal and Cath's leaf. node scripts/cath-902-subject.mjs <base> [shotTag]
import { chromium } from '@playwright/test'
const [base, tag] = [process.argv[2], process.argv[3]]
const b = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
const measure = () => [...document.querySelectorAll('.action-tray .actions > .action-item')].flatMap((c) => {
  const art = c.querySelector('svg.action-art[data-scene]')
  if (!art) return []
  const w = art.getBoundingClientRect()
  // the subject: the drawing after the land wash (7 shapes); a shape as wide as the window is land, not subject (a
  // group that wide is opened up: an Improvement's vignette carries its own band of ground)
  let [l, t, r, bt] = [Infinity, Infinity, -Infinity, -Infinity]
  const take = (k) => {
    const q = k.getBoundingClientRect()
    if (!q.width) return
    if (q.width > w.width * 0.9) { for (const c2 of k.children) take(c2); return }
    l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); bt = Math.max(bt, q.bottom)
  }
  for (const k of [...art.children].slice(7)) take(k)
  l = Math.max(l, w.left); t = Math.max(t, w.top); r = Math.min(r, w.right); bt = Math.min(bt, w.bottom)
  const area = Math.max(0, r - l) * Math.max(0, bt - t)
  // sample a 2 px grid over the subject box: a point is covered if any cover holds it
  const covers = [...c.querySelectorAll('.action-cost, .tooltip-trigger, .action-seal, .suggest-leaf')].map((e) => e.getBoundingClientRect()).filter((q) => q.width)
  let n = 0, hit = 0
  for (let x = l + 1; x < r; x += 2) for (let y = t + 1; y < bt; y += 2) { n++; if (covers.some((q) => x >= q.left && x <= q.right && y >= q.top && y <= q.bottom)) hit++ }
  return [{ name: (c.querySelector('.action-label')?.textContent ?? '').trim().slice(0, 24), art: art.dataset.art, win: [Math.round(w.width), Math.round(w.height)], subj: [Math.round(l - w.left), Math.round(t - w.top), Math.round(r - l), Math.round(bt - t)], area: Math.round(area / (w.width * w.height) * 100), free: n ? Math.round((1 - hit / n) * 100) : 0 }]
})
for (const [w, h] of [[390, 844], [360, 780]]) for (const seed of ['1', '4', '13', '22']) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: tag ? 2 : 1 })
  const p = await ctx.newPage()
  await p.goto(`${base}/`)
  await p.getByText('Quick Game').click()
  await p.locator('input[inputmode="numeric"]').waitFor({ state: 'attached' })
  const adv = p.getByRole('button', { name: 'Advanced' })
  if (await adv.isVisible()) await adv.click()
  await p.locator('input[inputmode="numeric"]').fill(seed)
  await p.getByRole('button', { name: 'Start' }).click()
  await p.waitForTimeout(3000)
  for (const c of await p.evaluate(measure)) console.log(w, seed, JSON.stringify(c))
  if (tag) await p.screenshot({ path: seed === '1' ? `${tag}-${w}.png` : `${tag}-${w}-s${seed}.png` })
  await ctx.close()
}
await b.close()

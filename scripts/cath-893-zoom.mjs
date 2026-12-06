// Plan item 893: the phone Setup's board, opened full size from the stage: every map at 390x844 and 360x780, the
// smallest region name in the stage and in the zoom. node scripts/cath-893-zoom.mjs http://localhost:4173 <outdir>/<tag>
import { chromium } from '@playwright/test'
const [base, tag] = [process.argv[2], process.argv[3]]
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const smallest = (sel) => (s) => {
  const svg = document.querySelector(s)
  if (!svg) return null
  let min = 99
  let name = 99
  for (const t of svg.querySelectorAll('text')) {
    if (!t.textContent.trim() || !t.getBoundingClientRect().width) continue
    const ctm = t.getScreenCTM()
    const px = parseFloat(getComputedStyle(t).fontSize) * (ctm ? Math.hypot(ctm.a, ctm.b) : 1)
    min = Math.min(min, px)
    // A region's name (three letters or more), not a count or a '?'.
    if (/[A-Za-z]{3}/.test(t.textContent)) name = Math.min(name, px)
  }
  const r = svg.getBoundingClientRect()
  return { min: +min.toFixed(1), name: +name.toFixed(1), w: Math.round(r.width), h: Math.round(r.height) }
}
for (const [w, h] of [[390, 844], [360, 780]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
  const p = await ctx.newPage()
  await p.goto(`${base}/`)
  await p.getByText('Quick Game').click()
  await p.locator('.setup-dot').nth(1).click()
  await p.waitForTimeout(1200)
  for (let k = 0; k < 3; k++) {
    const name = await p.locator('.map-stage-name').textContent()
    const stage = await p.evaluate(smallest(), '.setup-board-stage .opening-preview svg')
    await p.screenshot({ path: `${tag}-${w}-${k}-stage.png` })
    await p.locator('.setup-board-zoom').click()
    await p.waitForTimeout(600)
    const zoom = await p.evaluate(smallest(), '.board-zoom .opening-preview svg')
    await p.screenshot({ path: `${tag}-${w}-${k}-zoom.png` })
    await p.getByRole('button', { name: 'Close' }).click()
    await p.waitForTimeout(300)
    const closed = await p.locator('.board-zoom').count()
    console.log(w, name, JSON.stringify({ stage, zoom, closed }))
    await p.getByRole('button', { name: 'Next map' }).click()
    await p.waitForTimeout(800)
  }
  await ctx.close()
}
await b.close()

// Plan item 893: the phone Setup's step 2 (where): the board preview's width, its region names' and every text's
// rendered size. node scripts/cath-893-setup.mjs http://localhost:4173 <outdir>/<tag>
import { chromium } from '@playwright/test'
const [base, tag] = [process.argv[2], process.argv[3]]
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[390, 844], [360, 780]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
  const p = await ctx.newPage()
  await p.goto(`${base}/`)
  await p.getByText('Quick Game').click()
  await p.locator('.setup-dot').nth(1).click()
  await p.waitForTimeout(1500)
  await p.screenshot({ path: `${tag}-${w}.png` })
  const m = await p.evaluate(() => {
    const panel = document.querySelectorAll('.setup-panel')[1]
    const svg = panel.querySelector('svg')
    const sb = svg?.getBoundingClientRect()
    const small = []
    for (const el of panel.querySelectorAll('*')) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
      const r = el.getBoundingClientRect(); if (!r.width) continue
      let px = parseFloat(getComputedStyle(el).fontSize)
      const s = el.closest('svg'); if (s && el instanceof SVGElement) { const ctm = el.getScreenCTM(); px *= ctm ? Math.hypot(ctm.a, ctm.b) : 1 }
      if (px < 12) small.push(`${el.tagName}.${el.getAttribute('class') ?? ''} "${el.textContent.trim().slice(0, 24)}" ${px.toFixed(1)}`)
    }
    return { svg: sb && [Math.round(sb.x), Math.round(sb.y), Math.round(sb.width), Math.round(sb.height)], svgClass: svg?.getAttribute('class'), small }
  })
  console.log(w, JSON.stringify(m, null, 1))
  await ctx.close()
}
await b.close()

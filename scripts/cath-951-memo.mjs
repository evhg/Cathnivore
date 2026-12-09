// Plan item 951 probe: a Quick Game's first turn at 1440x900 (seed 7, DARK=1 for the dark theme); prints the plan
// strip, its rows, chips, pips and 'i'/'?' buttons, the MARKET/PLAN/LOG tabs, Pell's portrait and every text size
// under 13 px inside the plan; shoots the table and a crop. Needs a preview of dist/ on :4173. OUT=<dir>, TAG=<prefix>.
import { chromium } from 'playwright'
const OUT = process.env.OUT ?? '.'
const TAG = process.env.TAG ?? 'shot'
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
const sizes = process.env.P ? [['P', 390, 844], ['D', 1440, 900]] : process.env.M ? [['M', 1280, 800]] : [['D', 1440, 900]]
for (const [vp, w, h] of sizes) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, colorScheme: process.env.DARK ? 'dark' : 'light' })
  await page.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], playedAny: true })))
  await page.goto(`http://localhost:4173/cathnivore/?seed=${process.env.SEED ?? 7}`)
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.waitForTimeout(6000)
  if (process.env.HOVER) await page.locator('.plan-memo-chip').first().hover().catch(() => {})
  const m = await page.evaluate(() => {
    const box = (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom].map(Math.round).join(',') }
    const out = []
    for (const sel of ['.plan-strip', '.plan-strip > *', '.plan-plaque-tab', '.rival', '[class*=rival]', '[role=tablist]', '[role=tab]', '.plan-chip', '.plan-pip, [class*=pip]', '.plan-strip .tooltip-trigger, .plan-strip button[aria-label^="What"]']) {
      for (const e of document.querySelectorAll(sel)) if (e.getClientRects().length) out.push(`${sel.slice(0, 26).padEnd(26)} ${box(e)} ${(e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)}`)
    }
    const plan = document.querySelector('.plan-strip')
    const small = new Set()
    if (plan) for (const e of plan.querySelectorAll('*')) {
      const t = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('')
      if (!t || !e.getClientRects().length) continue
      const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || e.closest('.visually-hidden')) continue
      const fs = parseFloat(cs.fontSize); if (fs < 13) small.add(`${fs}px "${t.slice(0, 20)}" .${e.className}`)
    }
    out.push('under 13px: ' + [...small].join(' | '))
    return out.join('\n')
  })
  console.log(vp, '\n' + m)
  await page.screenshot({ path: `${OUT}/${TAG}-${vp}.png` })
  if (vp === 'D') await page.screenshot({ path: `${OUT}/${TAG}-${vp}-crop.png`, clip: { x: 1060, y: 0, width: 380, height: 460 } })
  await page.close()
}
await browser.close()

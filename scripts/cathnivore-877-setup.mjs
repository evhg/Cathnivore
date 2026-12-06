// Plan item 877: the phone Setup's producers as the hero choice. Measures step 1 at phone sizes and shoots it.
// Usage: preview Cathnivore on BASE (default :4181), OUT=<dir> node scripts/cathnivore-877-setup.mjs
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4181'
const out = process.env.OUT ?? 'e2e/screenshots/877'
const SIZES = [[390, 844], [360, 780], [1440, 900]]
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of SIZES) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600 })
  const p = await ctx.newPage()
  await p.goto(`${base}/`); await p.waitForTimeout(800)
  await p.getByText('Quick Game').click(); await p.waitForTimeout(1200)
  const m = await p.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top), h: Math.round(b.height), w: Math.round(b.width) } }
    const cards = [...document.querySelectorAll('.producer-card')].map((c) => Math.round(c.getBoundingClientRect().height))
    let minFont = 99, minWhat = ''
    for (const el of document.querySelectorAll('.setup [data-panel="1"] *, .setup .setup-header *')) {
      if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
      const cs = getComputedStyle(el); const b = el.getBoundingClientRect()
      if (cs.visibility === 'hidden' || b.width < 2 || b.height < 2 || cs.position === 'absolute' && cs.clip !== 'auto') continue
      const f = parseFloat(cs.fontSize); if (f < minFont) { minFont = f; minWhat = el.className + ' ' + el.textContent.slice(0, 20) }
    }
    return { cards, board: r('.setup-board-stage'), boardPct: Math.round(100 * (r('.setup-board-stage')?.h ?? 0) / innerHeight), start: r('.setup .start-button, .setup button.start, .setup [class*=start]'), scroll: document.scrollingElement.scrollHeight - innerHeight, minFont, minWhat }
  })
  console.log(w, h, JSON.stringify(m))
  await p.screenshot({ path: `${out}/setup-${w}x${h}.png` })
  await ctx.close()
}
await browser.close()

// Plan item 970: the phone Setup's three steps at 390x844 and 375x667 (and D for reference), with measurements.
//   npm run build && npx vite preview --port 4191 &  then  node scripts/cath-970-shots.mjs http://localhost:4191 <out-dir> <tag>
import { chromium } from '@playwright/test'
const [base, out, tag] = [process.argv[2], process.argv[3], process.argv[4]]
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
const sizes = [['P', 390, 844, true], ['S', 375, 667, true], ['N', 360, 780, true], ['D', 1440, 900, false]]
for (const [n, w, h, touch] of sizes) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, deviceScaleFactor: 1 })
  const p = await ctx.newPage()
  await p.goto(base + '/')
  await p.getByText('Quick Game').click()
  await p.getByRole('heading', { name: 'Quick Game' }).waitFor()
  await p.waitForTimeout(700)
  for (let s = 0; s < (n === 'D' ? 1 : 3); s++) {
    if (s > 0) { await p.locator('.setup-dot').nth(s).click(); await p.waitForTimeout(900) }
    const m = await p.evaluate(() => {
      const r = (q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)] }
      const panel = document.querySelector('.setup-panel[data-panel="' + (document.querySelector('.setup')?.dataset.step ?? '1') + '"]')
      const pb = panel?.getBoundingClientRect()
      const small = [...document.querySelectorAll('.setup *')].filter((e) => { const cs = getComputedStyle(e); const b = e.getBoundingClientRect(); return b.width > 0 && b.bottom > 0 && b.top < innerHeight && b.left < innerWidth && b.right > 0 && cs.visibility !== 'hidden' && [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) && parseFloat(cs.fontSize) < 14 }).map((e) => e.className + ':' + getComputedStyle(e).fontSize + ':' + e.textContent.trim().slice(0, 20))
      return { scrollY: document.scrollingElement.scrollHeight - innerHeight, hscroll: document.scrollingElement.scrollWidth - innerWidth, board: r('.setup-board-stage .opening-preview svg') ?? r('.opening-preview svg'), stage: r('.setup-board-stage'), dots: r('.setup-dots'), zoom: r('.setup-board-zoom-chip'), start: r('.setup-start'), panel: pb && [Math.round(pb.left), Math.round(pb.top), Math.round(pb.width), Math.round(pb.height), panel.scrollHeight - panel.clientHeight], small: small.slice(0, 12) }
    })
    console.log(n, s + 1, JSON.stringify(m))
    await p.screenshot({ path: `${out}/${tag}-${n}-step${s + 1}.png` })
  }
  await ctx.close()
}
await b.close()

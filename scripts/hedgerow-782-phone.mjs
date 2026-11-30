// Plan item 782: the phone's round drawer (Coming up) at 390x844, opened, for shots and measures.
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
await p.goto(`http://localhost:${process.env.PORT ?? 4180}/hedgerow/?2d&sandbox=1&level=${process.env.L ?? 27}`)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 30000 })
await p.evaluate(() => { const a = document.querySelector('#btn-auto'); if (a?.getAttribute('aria-pressed') === 'true') a.click(); window.hedgerow.game().wave = 13 })
await p.waitForTimeout(800)
await p.locator('.drawer-handle').click()
await p.waitForTimeout(800)
console.log(JSON.stringify(await p.evaluate(() => {
  const r = (q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] }
  return { panel: r('.panel'), intel: r('.field-intel'), strip: r('.round-strip'), cars: [...document.querySelectorAll('.round-convoy .chip-icon')].map((i) => Math.round(i.getBoundingClientRect().width)) }
})))
await p.screenshot({ path: process.env.OUT ?? 'p782.png' })
await b.close()

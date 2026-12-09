// Plan item 913 line 1: the Quick Game setup's opening preview at P: its size, and its region labels' size.
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4175'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h] of [[390, 844], [360, 780], [430, 932], [1440, 900]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: w < 500, isMobile: w < 500 })
  await p.goto(`${base}/cathnivore/?e2eHandFan=1`); await p.waitForTimeout(1200)
  await p.getByText('Quick Game').click(); await p.waitForTimeout(900)
  const r = await p.evaluate(() => {
    const s = document.querySelector('.setup'); const m = document.querySelector('.opening-preview .map')
    const mr = m?.getBoundingClientRect()
    const labels = [...document.querySelectorAll('.opening-preview .map text')].map((t) => { const q = t.getBoundingClientRect(); return { t: t.textContent, h: +q.height.toFixed(1), fs: getComputedStyle(t).fontSize, cls: t.getAttribute('class'), par: t.parentElement?.getAttribute('class'), vis: getComputedStyle(t).visibility, disp: getComputedStyle(t).display } }).filter((l) => l.h > 0)
    return { attrs: [...s.attributes].map((a) => a.name + '=' + a.value).join(' '), map: mr && [Math.round(mr.x), Math.round(mr.y), Math.round(mr.width), Math.round(mr.height)], labels: labels.slice(0, 14) }
  })
  console.log(w, JSON.stringify(r))
  if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/setup-${w}.png` })
  await p.close()
}
await b.close()

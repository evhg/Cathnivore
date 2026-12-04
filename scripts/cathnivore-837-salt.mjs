import { chromium } from '@playwright/test'
const [base, out] = [process.argv[2], process.argv[3]]
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [n, w, h, touch] of [['P', 390, 844, true], ['P360', 360, 800, true], ['D', 1440, 900, false]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, deviceScaleFactor: 2 })
  const p = await ctx.newPage()
  await p.goto(base + '/')
  await p.getByText('Quick Game').click()
  await p.getByRole('heading', { name: 'Quick Game' }).waitFor()
  await p.waitForTimeout(900)
  const m = await p.evaluate(() => [...document.querySelectorAll('svg.map .region-sign')].map((s) => {
    const t = s.querySelector('.region-name').getBoundingClientRect(), d = s.querySelector('.region-status')?.getBoundingClientRect(), pl = s.querySelector('.region-plaque').getBoundingClientRect()
    return `${s.getAttribute('data-sign')}: name ${t.left.toFixed(1)}-${t.right.toFixed(1)} plate ${pl.left.toFixed(1)}-${pl.right.toFixed(1)} disc ${d ? d.left.toFixed(1)+'-'+d.right.toFixed(1)+' gap '+(d.left-t.right).toFixed(1) : '-'}`
  }))
  console.log(n, '\n ' + m.join('\n '))
  const sm = await p.locator('svg.map .region-sign[data-sign="saltmarsh"]').boundingBox().catch(() => null)
  await p.screenshot({ path: `${out}-${n}.png` })
  if (sm) await p.screenshot({ path: `${out}-${n}-salt.png`, clip: { x: sm.x - 20, y: sm.y - 20, width: sm.width + 60, height: sm.height + 40 } })
  await ctx.close()
}
await b.close()

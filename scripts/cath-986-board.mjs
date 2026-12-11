import { chromium } from '@playwright/test'
const base = process.argv[2]
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [n, w, h] of [['D', 1440, 900], ['D2', 1280, 800]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage()
  await p.addInitScript(() => { let a = 971; Math.random = () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296) })
  await p.goto(base + '/?e2eHandFan=1')
  if (process.env.CSS) await p.addStyleTag({ content: process.env.CSS })
  await p.getByText('Quick Game').click()
  await p.getByRole('button', { name: 'Start' }).click()
  await p.mouse.move(2, 2)
  await p.waitForTimeout(2500)
  const m = await p.evaluate(() => {
    const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] }
    const polys = [...document.querySelectorAll('.region-hex polygon')].map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0)
    const hexB = Math.max(...polys.map((q) => q.bottom)), hexT = Math.min(...polys.map((q) => q.top))
    const hexL = Math.min(...polys.map((q) => q.left)), hexR = Math.max(...polys.map((q) => q.right))
    const hand = r(document.querySelector('.table-hand'))
    const cards = [...document.querySelectorAll('.table-hand .action-item')].map((e) => e.getBoundingClientRect().top)
    return { hex: [hexL, hexT, hexR, hexB].map(Math.round), wrap: r(document.querySelector('.map-wrap')), svg: r(document.querySelector('svg.map')), hand, cardTop: Math.round(Math.min(...cards)), bubble: r(document.querySelector('[data-producer-line]')) }
  })
  console.log(n, JSON.stringify(m))
  await p.screenshot({ path: `${process.argv[3]}/${process.argv[4]}-${n}.png` })
}
await b.close()

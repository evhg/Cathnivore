// Plan item 879 probe: the Market Board at D (Quick Game table): each object's and figure's size, its box against
// Highmoor's label, the map key and the Hollowell slab; a crop of the board's corner. OUT=prefix, DARK=1, PORT.
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [w, h] of [[1440, 900], [1280, 800], [1920, 1080]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, colorScheme: process.env.DARK ? 'dark' : 'light' })
  await p.goto(`http://localhost:${process.env.PORT ?? 4173}/`)
  await p.getByText('Quick Game').click()
  await p.getByRole('button', { name: 'Start' }).click()
  await p.locator('.table-cath').waitFor()
  await p.waitForTimeout(2500)
  const m = await p.evaluate(() => {
    const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } }
    const meet = (a, z) => !!a && !!z && a.x < z.x + z.w && z.x < a.x + a.w && a.y < z.y + z.h && z.y < a.y + a.h
    const board = r(document.querySelector('.market-board'))
    const objs = [...document.querySelectorAll('.market-board svg.board-object')].map((e) => ({ k: e.dataset.object, ...r(e) }))
    const nums = [...document.querySelectorAll('.market-board .board-num')].map((e) => parseFloat(getComputedStyle(e).fontSize))
    const highmoor = [...document.querySelectorAll('text, .region-label, [class*=label]')].find((e) => /Highmoor/.test(e.textContent ?? '') && e.getBoundingClientRect().width < 300)
    const key = document.querySelector('.map-key, .map-legend, [class*=map-key]')
    const slab = document.querySelector('.plan-strip')
    const pell = document.querySelector('.rival-frame')
    return { board, objs, nums, highmoor: r(highmoor), key: r(key), slab: r(slab), pell: r(pell), onHighmoor: meet(board, r(highmoor)), onKey: meet(board, r(key)), onSlab: meet(board, r(slab)), onPell: meet(board, r(pell)) }
  })
  console.log(w, JSON.stringify(m))
  if (process.env.OUT) {
    await p.screenshot({ path: `${process.env.OUT}-${w}.png` })
    const bb = m.board
    await p.screenshot({ path: `${process.env.OUT}-${w}-crop.png`, clip: { x: Math.max(0, bb.x - 20), y: Math.max(0, bb.y - 20), width: Math.min(560, w), height: 300 } })
  }
  await p.close()
}
await b.close()

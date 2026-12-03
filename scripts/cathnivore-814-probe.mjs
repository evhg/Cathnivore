// Plan item 814: the desktop plan's text sizes, the board's box and what overlaps it (CSS px).
// Usage: a dist-site preview on :4180, then node scripts/cathnivore-814-probe.mjs [width] [height]
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4180'
const [w, h] = [Number(process.argv[2] ?? 1440), Number(process.argv[3] ?? 900)]
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: w, height: h } })
await p.goto(`${base}/cathnivore/?e2eHandFan=1`); await p.waitForTimeout(1200)
await p.getByText('Quick Game').click(); await p.waitForTimeout(600)
await p.getByRole('button', { name: 'Start' }).click(); await p.mouse.move(2, 2); await p.waitForTimeout(2500)
console.log(JSON.stringify(await p.evaluate(() => {
  const box = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] }
  const plan = document.querySelector('.plan-strip')
  const sizes = {}
  for (const el of plan ? plan.querySelectorAll('*') : []) {
    const t = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ')
    if (t && el.getBoundingClientRect().width) sizes[t.slice(0, 24)] = parseFloat(getComputedStyle(el).fontSize)
  }
  const board = document.querySelector('.map-wrap svg')
  const regions = [...document.querySelectorAll('g[data-region] > polygon, g[data-region] polygon')].slice(0, 0)
  const regs = [...document.querySelectorAll('g[data-region]')].map((g) => [g.dataset.region, box(g)])
  const others = [...document.querySelectorAll('.table-producer, .producer-line, .table-producer-line, .table-cath')].map((e) => [e.className.split(' ')[0], box(e)])
  return { plan: plan && box(plan), sizes, board: board && box(board), regs, others }
}), null, 1))
await b.close()

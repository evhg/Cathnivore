// Plan item 823: what lies under Cath's portrait at the board's foot-left on a phone.
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
const p = await c.newPage()
await p.goto('http://localhost:4180/runnel/')
await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, climbDone: true, seenHelp: true })))
await p.goto('http://localhost:4180/runnel/'); await p.waitForTimeout(2000)
console.log(await p.evaluate(() => {
  const face = document.querySelector('.app > .host .host-face'); face.style.visibility = 'hidden'
  const out = []
  for (const s of document.querySelectorAll("*")) { const r = s.getBoundingClientRect(); if (r.left < 100 && r.right > 100 && r.top < 663 && r.bottom > 663 && r.width < 400) out.push("bbox: " + s.tagName + "." + String(s.getAttribute("class") ?? s.id).slice(0, 50) + " " + [r.left, r.top, r.right, r.bottom].map(Math.round)) }
  for (const [x, y] of [[40, 640], [60, 650], [80, 663], [100, 663], [140, 663], [200, 672], [60, 672]]) {
    const els = document.elementsFromPoint(x, y).slice(0, 4).map((e) => `${e.tagName.toLowerCase()}.${String(e.getAttribute('class') ?? '').slice(0, 40)}`)
    out.push(`${x},${y}: ${els.join(' < ')}`)
  }
  return out.join('\n')
}))
await b.close()

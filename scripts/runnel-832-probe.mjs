// Plan item 832: the phone's fields-watered bar (critique: no label). Shoots P and D and lists what sits at its spot.
import { chromium } from '@playwright/test'
const out = process.argv[2] ?? 'r832'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w, h, mob] of [[390, 844, true], [1440, 900, false]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, deviceScaleFactor: 1 })
  const p = await c.newPage()
  await p.goto('http://localhost:4180/runnel/')
  await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, climbDone: true, seenHelp: true })))
  await p.goto('http://localhost:4180/runnel/'); await p.waitForTimeout(2500)
  await p.screenshot({ path: `${out}-${w}.png` })
  if (mob) console.log(await p.evaluate(() => {
    const o = []
    for (const s of document.querySelectorAll('*')) { const r = s.getBoundingClientRect(); if (r.left < 200 && r.right > 200 && r.top < 676 && r.bottom > 672 && r.height < 60) o.push(s.tagName + '.' + String(s.getAttribute('class') ?? s.id).slice(0, 60) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round) + ' aria=' + s.getAttribute('aria-label') + ' text=' + (s.textContent ?? '').trim().slice(0, 30)) }
    for (const e of document.querySelectorAll('.progress-count, .vl-sign, [class*=garden-sign], text')) { const r = e.getBoundingClientRect(); if (r.width && r.top > 600 && r.top < 700) o.push('near: ' + e.tagName + '.' + String(e.getAttribute('class')).slice(0, 40) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round) + ' ' + (e.textContent ?? '').slice(0, 20)) }
    return o.join('\n')
  }))
  await c.close()
}
await b.close()

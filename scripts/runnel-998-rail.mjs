// Plan item 998 probe: at 1440x900, every visible text run in the D rail (#rail and its host): its font size, the
// first words and its box; and how many runs are under 14 px.
import { chromium } from 'playwright'
const base = process.env.BASE ?? 'http://localhost:4180'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.goto(`${base}/runnel/`)
await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, climbDone: true, seenHelp: true })))
await p.goto(`${base}/runnel/`)
await p.waitForTimeout(2500)
const runs = await p.evaluate(() => {
  const out = []
  const walk = (n) => {
    for (const c of n.childNodes) {
      if (c.nodeType === 3 && c.textContent.trim()) {
        const e = c.parentElement, cs = getComputedStyle(e), r = e.getBoundingClientRect()
        if (r.width && cs.visibility !== 'hidden' && cs.display !== 'none' && r.bottom > 0 && r.top < innerHeight && r.left < 360) out.push({ size: parseFloat(cs.fontSize), cls: e.className?.baseVal ?? e.className, text: c.textContent.trim().slice(0, 32), y: Math.round(r.top) })
      } else if (c.nodeType === 1) walk(c)
    }
  }
  walk(document.querySelector('.app') ?? document.body)
  return out
})
const small = runs.filter((r) => r.size < 14)
console.log(`runs ${runs.length}, under 14 px: ${small.length}`)
for (const r of small) console.log(r.size, r.y, String(r.cls).slice(0, 30), '|', r.text)
await b.close()

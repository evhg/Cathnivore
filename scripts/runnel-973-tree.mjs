import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 375, height: 667 } })
await p.goto('http://localhost:4180/runnel/')
await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, climbDone: true, seenHelp: true })))
await p.goto('http://localhost:4180/runnel/'); await p.waitForTimeout(3000)
console.log(await p.evaluate(() => {
  const out = []
  const walk = (e, d) => { for (const c of e.children) { const r = c.getBoundingClientRect(); if (r.height < 2 || r.top > 700) continue; out.push(`${'  '.repeat(d)}${c.tagName.toLowerCase()}.${String(c.getAttribute('class') ?? '').split(' ')[0]}#${c.id} ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`); if (d < 3 && !['svg'].includes(c.tagName.toLowerCase())) walk(c, d + 1) } }
  walk(document.querySelector('.app'), 0); return out.join('\n')
}))
await b.close()

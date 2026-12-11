import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 375, height: 667 } })
await p.goto('http://localhost:4180/hedgerow/?sandbox=1&2d')
await p.evaluate(() => { const s = {}; for (let i = 1; i <= 30; i++) s[i] = 3; localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: {}, seen: {}, tips: { all: true } })) })
await p.goto('http://localhost:4180/hedgerow/?2d'); await p.waitForTimeout(3000)
console.log(await p.evaluate(() => { const h = document.querySelector('li.act-has-card .act-head'); const out = []; const walk = (e, d) => { for (const c of e.children) { const r = c.getBoundingClientRect(); out.push('  '.repeat(d) + c.tagName.toLowerCase() + '.' + String(c.getAttribute('class')).split(' ').slice(0,2).join('.') + ' ' + Math.round(r.top) + '-' + Math.round(r.bottom)); if (d < 1) walk(c, d + 1) } }; walk(h.parentElement, 0); return out.slice(0, 20).join('\n') }))
await b.close()

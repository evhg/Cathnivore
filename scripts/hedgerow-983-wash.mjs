import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 390, height: 844 } })
await p.goto('http://localhost:4180/hedgerow/?sandbox=1&2d')
await p.evaluate(() => { const s = {}; for (let i = 1; i <= 30; i++) s[i] = 3; localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: {}, seen: {}, tips: { all: true } })) })
await p.goto('http://localhost:4180/hedgerow/?2d'); await p.waitForTimeout(3500)
console.log(await p.evaluate(() => [600, 630, 650].map((y) => document.elementsFromPoint(195, y).slice(0, 6).map((e) => e.tagName + '.' + String(e.getAttribute('class')).split(' ').slice(0, 2).join('.') + (getComputedStyle(e).backgroundImage.includes('gradient') ? '[grad]' : '') + (getComputedStyle(e, '::after').backgroundImage.includes('gradient') ? '[after-grad]' : '') + (getComputedStyle(e, '::before').backgroundImage.includes('gradient') ? '[before-grad]' : '')).join(' > ')).join('\n')))
await b.close()

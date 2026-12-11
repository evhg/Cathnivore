import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.goto('http://localhost:4180/hedgerow/?sandbox=1&2d')
await p.evaluate(() => { const s = {}; for (let i = 1; i < 30; i++) s[i] = 3; localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { 30: true }, seen: {}, tips: { all: true } })) })
await p.goto('http://localhost:4180/hedgerow/?sandbox=1&2d&level=30'); await p.waitForTimeout(3000)
await p.screenshot({ path: '/tmp/claude-0/s/309085559823/scratchpad/l30-2d.png' })
await b.close()

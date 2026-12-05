// Plan item 871 probe: bark-spec setup (round 1, l27 2D), push a rally, log her mood and page errors. Needs :4175.
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
p.on('pageerror', (e) => console.log('ERR', e.message, e.stack?.split('\n').slice(0, 3).join(' | ')))
const base = 'http://localhost:4175'
const lv = process.env.LEVEL ?? '27'
await p.goto(base + '/hedgerow/?sandbox=1&2d')
await p.evaluate((lv) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, 3])), seenBefore: { [lv]: true }, seen: {}, tips: Object.fromEntries('ambush boss-move bridge build down early hero knock neighbours neighbours-intro pie pie-ready pop post-uncovered rally rally-intro send showdown spec upgrade x5'.split(' ').map((k) => [k, true])) })), lv)
await p.goto(base + '/hedgerow/?sandbox=1&2d&level=' + lv)
await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
await p.addStyleTag({ content: '#intro { display: none !important; }' })
await p.evaluate(() => window.hedgerow.sendWave(window.hedgerow.game()))
await p.waitForTimeout(300)
await p.evaluate(() => { document.querySelector('.intro:not([hidden]) .intro-go')?.click(); document.getElementById('intro').hidden = true; document.getElementById('bubble').hidden = true })
console.log('phase', await p.evaluate(() => [window.hedgerow.game().phase, window.hedgerow.game().paused]))
console.log('bark', await p.evaluate(() => window.hedgerow.testBark('leak')))
await p.waitForTimeout(700)
await p.evaluate(() => window.hedgerow.game().events.push({ type: 'rally' }))
const m = []
for (let i = 0; i < 20; i++) { m.push(await p.evaluate(() => window.hedgerow.heroMood())); await p.waitForTimeout(100) }
console.log(m.join(' '))
await b.close()

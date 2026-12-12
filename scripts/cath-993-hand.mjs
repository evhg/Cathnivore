import { chromium } from 'playwright'
const [out, w = 390, h = 844, seed = '7'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const mob = +w < 600
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, hasTouch: mob, isMobile: mob })
await p.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], playedAny: true })))
await p.goto(`http://localhost:4173/cathnivore/?e2eHandFan=1&seed=${seed}`)
await p.getByText('Quick Game').click()
await p.getByRole('button', { name: 'Start' }).click()
await p.locator('.game').waitFor(); await p.waitForTimeout(3500)
await p.screenshot({ path: out })
const info = await p.evaluate(() => [...document.querySelectorAll('.action-tray .action-item')].map(c => { const r = c.getBoundingClientRect(); return { cls: c.className, n: c.querySelector('.action-name')?.innerText.replace(/\n/g,' '), box: [r.x, r.y, r.width, r.height].map(Math.round), tr: getComputedStyle(c).transform } }))
console.log(JSON.stringify(info, null, 0))
await b.close()

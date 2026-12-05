// Plan item 876: The List's cards on the phone title (the sealed card's name row). node scripts/ns-876-list.mjs <base> <out.png>
import { chromium } from '@playwright/test'
const [base, out] = [process.argv[2] ?? 'http://localhost:4175', process.argv[3]]
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
const p = await (await b.newContext({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage()
await p.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
await p.goto(`${base}/nightshift/?shot`)
await p.waitForSelector('#the-list-wall .mug', { timeout: 120000 })
await p.waitForTimeout(3000)
console.log(await p.evaluate(() => 'wall ' + Math.round(document.getElementById('the-list-wall').getBoundingClientRect().height) + ' list top ' + Math.round(document.querySelector('.the-list').getBoundingClientRect().top) + ' tab ' + JSON.stringify(document.getElementById('ledger-tab').getBoundingClientRect())), await p.evaluate(() => [...document.querySelectorAll('#the-list-wall .mug')].slice(0, 3).map((m) => { const n = m.querySelector('.mug-name').getBoundingClientRect(); const r = m.querySelector('.rumour').getBoundingClientRect(); return `${m.className} name ${Math.round(n.width)}x${Math.round(n.height)} rumour top ${Math.round(r.top - m.getBoundingClientRect().top)}` }).join('\n')))
const wall = await p.locator('#the-list-wall').boundingBox()
await p.screenshot({ path: out, clip: { x: 0, y: Math.max(0, wall.y - 20), width: 390, height: Math.min(844 - wall.y + 20, wall.height + 40) } })
await b.close()

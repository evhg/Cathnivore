// Plan item 814: desktop game shots at 1440x900 and 1280x800, plain and with the Expand move hovered.
// Usage: a dist-site preview on :4180, then node scripts/cathnivore-814-shots.mjs <out-prefix> [light|dark]
import { chromium } from '@playwright/test'
const out = process.argv[2]; const scheme = process.argv[3] ?? 'light'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [w,h] of [[1440,900],[1280,800]]) {
const p = await b.newPage({ viewport: { width: w, height: h }, colorScheme: scheme })
await p.goto(`http://localhost:4180/cathnivore/?e2eHandFan=1`); await p.waitForTimeout(1200)
await p.getByText('Quick Game').click(); await p.waitForTimeout(600)
await p.getByRole('button', { name: 'Start' }).click(); await p.mouse.move(2, 2); await p.waitForTimeout(2500)
await p.screenshot({ path: `${out}-${w}-${scheme}.png` })
await p.locator('.plan-strip-item > button').nth(1).hover(); await p.waitForTimeout(800); await p.screenshot({ path: `${out}-${w}-${scheme}-hover.png` })
const info = await p.evaluate(() => {
  const box = (e) => { if(!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] }
  return { mapwrap: box(document.querySelector('.map-wrap')), rail: box(document.querySelector('.desktop-rail, .rail')), table: [...document.querySelectorAll('.game > *, .table > *')].slice(0,20).map(e=>[e.className.toString().slice(0,40), box(e)]) }
})
console.log(w, JSON.stringify(info))
await p.close() }
await b.close()

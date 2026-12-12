// Plan item 996 line 9: the phone hand's count plate against the producers' name tags (390x844, seed 7).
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
const row = p.locator('.action-tray .actions').first()
await row.evaluate((r) => r.scrollBy({ left: 400 })); await p.waitForTimeout(800)
await p.screenshot({ path: out })
const info = await p.evaluate(() => {
  const box = (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom].map(Math.round) }
  const plate = document.querySelector('.hand-count:not([hidden])')
  const tags = [...document.querySelectorAll('.table-producer-name')]
  return { plate: plate && box(plate), tags: tags.map((t) => [t.tagName, String(t.className?.baseVal ?? t.className).slice(0, 60), t.textContent.slice(0, 20), box(t)]) }
})
console.log(JSON.stringify(info, null, 1))
await b.close()

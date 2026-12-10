// Plan item 936 probe: the one-region Role card on the phone tray (needs dist/ on :4173): its line and a shot of the tray.
// node scripts/cath-936-role.mjs <out.png> [w h]
import { chromium } from 'playwright'
const [out, w = 360, h = 780] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 3, hasTouch: true, isMobile: true })
await p.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], playedAny: true })))
await p.goto('http://localhost:4173/cathnivore/')
await p.getByText('Quick Game').click()
await p.getByRole('button', { name: 'Start' }).click()
await p.locator('.game').waitFor(); await p.waitForTimeout(2500)
const role = p.locator('.action-tray .actions > .action-item:has(.action-pick-what)')
console.log('role cards with a head:', await role.count())
if (await role.count()) {
  await role.first().evaluate((e) => e.scrollIntoView({ inline: 'center', block: 'nearest' })); await p.waitForTimeout(800)
  console.log(await role.first().evaluate((it) => { const f = it.querySelector('button'), pk = it.querySelector('.action-pick'), fr = f.getBoundingClientRect(), r = pk.getBoundingClientRect(); return JSON.stringify({ line: pk.textContent, fs: getComputedStyle(pk).fontSize, lines: Math.round(r.height / parseFloat(getComputedStyle(pk).lineHeight)), footGap: Math.round(fr.bottom - r.bottom), over: f.scrollHeight - f.clientHeight }) }))
  const bx = await p.locator('.action-tray').boundingBox()
  await p.screenshot({ path: out, clip: { x: 0, y: bx.y - 10, width: +w, height: bx.height + 20 } })
}
await b.close()

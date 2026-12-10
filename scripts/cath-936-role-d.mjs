// Plan item 936 probe: the one-region Role card in the desktop hand (needs dist/ on :4173): its pick line at rest and
// held (hovered), the card's height and any text past its foot, and shots of the hand.
// node scripts/cath-936-role-d.mjs <out-prefix> [w h]
import { chromium } from 'playwright'
const [out, w = 1440, h = 900] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2 })
await p.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], playedAny: true })))
await p.goto('http://localhost:4173/cathnivore/')
await p.getByText('Quick Game').click()
await p.getByRole('button', { name: 'Start' }).click()
await p.locator('.game').waitFor(); await p.waitForTimeout(2500)
const role = p.locator('.table-hand .action-item:has(.action-pick-what)')
console.log('role cards with a head:', await role.count())
const read = () => role.first().evaluate((it) => {
  const f = it.querySelector('button'), pk = it.querySelector('.action-pick'), fr = f.getBoundingClientRect(), r = pk.getBoundingClientRect()
  const vis = [...pk.children].filter((c) => getComputedStyle(c).display !== 'none').map((c) => c.textContent).join('|')
  let past = 0
  for (const t of it.querySelectorAll('.action-label *')) { const rr = t.getBoundingClientRect(); if (rr.height && getComputedStyle(t).display !== 'none') past = Math.max(past, Math.round(rr.bottom - fr.bottom)) }
  return JSON.stringify({ text: pk.innerText, vis, fs: getComputedStyle(pk).fontSize, card: Math.round(it.getBoundingClientRect().height), past })
})
if (await role.count()) {
  console.log('rest', await read())
  const hb = await p.locator('.table-hand').boundingBox()
  const clip = { x: 0, y: hb.y - 140, width: +w, height: hb.height + 150 }
  await p.screenshot({ path: `${out}-rest.png`, clip })
  await role.first().hover(); await p.waitForTimeout(600)
  console.log('held', await read())
  await p.screenshot({ path: `${out}-held.png`, clip })
}
await b.close()

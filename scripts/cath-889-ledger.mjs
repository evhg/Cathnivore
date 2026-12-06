// Plan item 889 probe: plays a Quick Game (seed 7) to round N by grafting, keeps the save in the scratchpad, and
// shoots the ledger rail at D (1440x900) and the phone log at P (390x844). Usage: node scripts/cath-889-ledger.mjs <outDir> [round]
// Needs a preview on :4173 (npx vite preview --port 4173).
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const out = process.argv[2] ?? 'scratch889'
const upTo = Number(process.argv[3] ?? 4)
const scheme = process.argv[4] ?? 'light'
fs.mkdirSync(out, { recursive: true })
const KEY = 'cathnivore:save:v1'
const saveFile = path.join(out, `save-r${upTo}.json`)
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})

async function play(page, round) {
  await page.goto('http://localhost:4173/')
  await page.getByText('Quick Game').click()
  await page.locator('input[inputmode="numeric"]').waitFor({ state: 'attached' })
  const adv = page.getByRole('button', { name: 'Advanced' })
  if (await adv.isVisible()) await adv.click()
  await page.locator('input[inputmode="numeric"]').fill('7')
  await page.getByRole('button', { name: 'Start' }).click()
  for (let guard = 0; guard < 240; guard++) {
    const r = Number(await page.locator('.plan-strip').getAttribute('data-round'))
    const choose = page.getByRole('button', { name: /^Choose / }).first()
    if (await choose.isVisible().catch(() => false)) await choose.click({ timeout: 2000 }).catch(() => {})
    const g = page.getByRole('button', { name: /^Graft:/ }).first()
    if (r >= round && (await g.isEnabled({ timeout: 300 }).catch(() => false))) break
    if (await g.isEnabled({ timeout: 500 }).catch(() => false)) await g.click({ timeout: 2000 }).catch(() => {})
    else await page.mouse.click(4, 4)
    await page.waitForTimeout(250)
  }
  await page.waitForTimeout(2500)
  console.log(await page.evaluate(() => {
    const l = document.querySelector('.actions-sheet .round-ledger'); const r = (e) => e && JSON.stringify(e.getBoundingClientRect().toJSON())
    return JSON.stringify({ ds: { ...l?.dataset }, ledger: r(l), roll: r(l?.querySelector('.round-ledger-roll')), page: r(l?.querySelector('.bea-page')), book: r(document.querySelector('.rail-book')) })
  }))
  const box = await page.locator('.actions-sheet .round-ledger').boundingBox()
  if (box) await page.screenshot({ path: path.join(out, `r${round}-live-ledger.png`), clip: { x: box.x - 20, y: box.y - 40, width: box.width + 40, height: box.height + 60 } })
  await page.screenshot({ path: path.join(out, `r${round}-live-D.png`) })
  return page.evaluate((k) => localStorage.getItem(k), KEY)
}

if (!fs.existsSync(saveFile)) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: scheme })
  const save = await play(page, upTo)
  fs.writeFileSync(saveFile, save)
  await page.close()
}
const save = fs.readFileSync(saveFile, 'utf8')
for (const [name, vp] of [['D', { width: 1440, height: 900 }], ['P', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1, colorScheme: scheme })
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1') } }, [KEY, save])
  await page.goto('http://localhost:4173/')
  await page.getByRole('button', { name: /Continue|Resume/ }).first().click()
  await page.waitForTimeout(3000)
  await page.screenshot({ path: path.join(out, `r${upTo}-${name}.png`) })
  if (name === 'P') {
    const log = page.getByRole('button', { name: /^Log/i }).first()
    if (await log.count()) { await log.click().catch(() => {}); await page.waitForTimeout(1200); await page.screenshot({ path: path.join(out, `r${upTo}-${name}-log.png`) }) }
  } else {
    const box = await page.locator('.actions-sheet .round-ledger').boundingBox()
    if (box) await page.screenshot({ path: path.join(out, `r${upTo}-${name}-ledger.png`), clip: { x: box.x - 20, y: box.y - 40, width: box.width + 40, height: box.height + 60 } })
    console.log(name, 'ledger', JSON.stringify(box))
  }
  await page.close()
}
await browser.close()

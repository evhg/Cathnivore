// Plan item 934 probe: shoots the daily's first-day coach at each step, P and D, on a fresh save.
// SHOT=<dir>; needs a dist-site preview (SITE_URL, default :4175).
import { chromium } from 'playwright'
const base = process.env.SITE_URL ?? 'http://localhost:4175'
const dir = process.env.SHOT ?? 'e2e/screenshots/s934'
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const [name, w, h] of [['P', 390, 844], ['D', 1440, 900]]) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, colorScheme: process.env.DARK ? 'dark' : 'light' })).newPage()
  await page.addInitScript(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, daily: {}, practice: {}, results: {}, bestPractice: {}, practiceSolved: 0, seenHelp: true, climbDone: true })))
  await page.goto(`${base}/runnel/?nohelp&coach`)
  await page.waitForTimeout(1500)
  const step = () => page.evaluate(() => document.body.dataset.coach ?? '')
  const tgt = page.locator('#board .tiles > g.cell.lesson-target polygon.tile')
  await page.screenshot({ path: `${dir}/${process.env.DARK ? 'dk-' : ''}${name}-1.png` })
  for (let i = 0; i < 6 && (await step()) === '1'; i++) { await tgt.click({ force: true }); await page.waitForTimeout(200) }
  console.log(name, 'after turns: step', await step(), '|', await page.locator('#host-line').textContent())
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${dir}/${process.env.DARK ? 'dk-' : ''}${name}-2.png` })
  if ((await step()) === '2') {
    const b = await tgt.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(800); await page.mouse.up()
  }
  await page.waitForTimeout(500)
  console.log(name, 'after pin: step', await step(), '|', await page.locator('#host-line').textContent())
  await page.screenshot({ path: `${dir}/${process.env.DARK ? 'dk-' : ''}${name}-3.png` })
}
await browser.close()

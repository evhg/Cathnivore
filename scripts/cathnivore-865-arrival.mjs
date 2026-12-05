// Plan item 865 probe: Quick Game's Start lands on the table. Pauses the arrival's animations at set times (ms) and
// shoots each, P and D, then the final table. OUT=dir, TAG=name, AT=ms list, CALM=1 for reduced motion, URL (:4180).
import { chromium } from '@playwright/test'
const URL = process.env.URL ?? 'http://localhost:4180/?e2eHandFan=1&depart'
const OUT = process.env.OUT ?? '.'
const TAG = process.env.TAG ?? 'after'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [name, w, h] of [['D', 1440, 900], ['P', 390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, reducedMotion: process.env.CALM ? 'reduce' : 'no-preference' })
  await p.goto(URL); await p.waitForTimeout(1200)
  await p.getByText('Quick Game').click(); await p.waitForTimeout(900)
  await p.screenshot({ path: `${OUT}/${TAG}-${name}-setup.png` })
  await p.locator('button.setup-start').click()
  await p.waitForFunction(() => document.querySelector('.table-arrival[data-opening="run"]') && document.getAnimations().length > 0, null, { timeout: 5000 }).catch(() => {})
  const info = await p.evaluate(() => { const a = document.getAnimations(); a.forEach((x) => x.pause()); return { n: a.length, transforms: a.filter((x) => x.effect.getKeyframes().some((k) => k.transform || k.scale || k.translate)).length } })
  for (const at of (process.env.AT ?? '120,300,500,700').split(',').map(Number)) {
    await p.evaluate((t) => document.getAnimations().forEach((x) => { x.currentTime = t }), at)
    await p.waitForTimeout(120)
    await p.screenshot({ path: `${OUT}/${TAG}-${name}-t${at}.png` })
  }
  await p.evaluate(() => document.getAnimations().forEach((x) => x.play()))
  await p.waitForTimeout(1600)
  await p.screenshot({ path: `${OUT}/${TAG}-${name}-final.png` })
  console.log(name, JSON.stringify(info), await p.evaluate(() => document.querySelector('.table-arrival')?.getAttribute('data-opening')))
  await p.close()
}
await b.close()

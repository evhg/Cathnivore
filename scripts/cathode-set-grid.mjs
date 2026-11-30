// Plan item 767: which part of each class's set flat a phone's pick actually shows, with Cath and the UI in place (hiding
// her reframes the camera, so cathode-767-measure.mjs's frame is not the player's): the flats get a metre grid,
// labelled x,y. Needs a dist-site preview on :4186.
//   PLAYWRIGHT_CHROMIUM_PATH=... node scripts/cathode-set-grid.mjs <outdir> [classes]
import { chromium } from '@playwright/test'
const [out, classes='ghost,butcher,gunslinger,wirewitch,fixer'] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
// VP=1440x900 maps the desktop frame instead (quality high, no touch).
const [vw, vh] = (process.env.VP ?? '390x844').split('x').map(Number)
const desk = vw > 900
const ctx = await b.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, hasTouch: !desk })
await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full' })))
for (const cls of classes.split(',')) {
  const p = await ctx.newPage()
  await p.goto(`http://localhost:4186/nightshift/?front=classpick&shot&t=8&quality=${desk ? 'high' : 'phone'}&class=${cls}`, { timeout: 180_000 })
  await p.waitForFunction(() => window.cathodeFront?.ready, null, { timeout: 400_000 })
  await p.evaluate(() => {
    const sc = window.cathodeFront.scene()
    const c = document.createElement('canvas'); c.width = 1100; c.height = 550
    const g = c.getContext('2d'); g.fillStyle = '#334'; g.fillRect(0, 0, 1100, 550)
    g.font = 'bold 22px sans-serif'
    for (let xm = -5.5; xm <= 5.5; xm += 0.25) { const x = (xm + 5.5) * 100; g.fillStyle = Math.abs(xm % 1) < 0.01 ? '#ff0' : '#888'; g.fillRect(x - 1, 0, 2, 550) }
    for (let ym = 0; ym <= 5.5; ym += 0.25) { const y = 550 - ym * 100; g.fillStyle = Math.abs(ym % 1) < 0.01 ? '#0ff' : '#888'; g.fillRect(0, y - 1, 1100, 2) }
    g.fillStyle = '#fff'
    for (let xm = -5; xm <= 5; xm += 0.5) for (let ym = 0.5; ym <= 5; ym += 0.5) g.fillText(`${xm},${ym}`, (xm + 5.5) * 100 + 3, 550 - ym * 100 - 4)
    const T = new (sc.world.scene.getObjectByName('front-sets').children[0].children[0].material.map.constructor)(c)
    T.colorSpace = 'srgb'
    const fs = sc.world.scene.getObjectByName('front-sets')
    for (const ch of fs.children) for (const m of ch.children) if (m.geometry?.parameters?.width === 11) { m.material.map = T; m.material.color.setScalar(1); m.material.needsUpdate = true }
    sc.setTime(8)
  })
  await p.waitForTimeout(2500)
  await p.screenshot({ path: `${out}/grid-${desk ? 'D-' : ''}${cls}.png`, timeout: 300_000 })
  await p.close()
}
await b.close()

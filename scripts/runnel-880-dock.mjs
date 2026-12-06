// Plan item 880 probe: on an upright phone, Cath's line (.host-line) against the hex board's drawn tiles, Bea's garden
// and its sign, the fields bar and the strip under the stage; fresh, then after TAPS random taps. W/H, PORT, TAPS.
import { chromium } from '@playwright/test'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [w, h] of [[Number(process.env.W ?? 390), Number(process.env.H ?? 844)], [360, 780]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true })
  const p = await ctx.newPage()
  await p.goto(`http://localhost:${process.env.PORT ?? 4175}/runnel/?nohelp`)
  await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, climbDone: true, seenHelp: true })))
  await p.goto(`http://localhost:${process.env.PORT ?? 4175}/runnel/?nohelp`)
  await p.waitForSelector('#board polygon.tile'); await p.waitForTimeout(1200)
  const measure = () => p.evaluate(() => {
    const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return b.width ? { x: Math.round(b.x), y: Math.round(b.y), r: Math.round(b.right), b: Math.round(b.bottom) } : null }
    const tiles = [...document.querySelectorAll('#board polygon.tile')].map((t) => t.getBoundingClientRect())
    const tb = { x: Math.round(Math.min(...tiles.map((t) => t.left))), y: Math.round(Math.min(...tiles.map((t) => t.top))), r: Math.round(Math.max(...tiles.map((t) => t.right))), b: Math.round(Math.max(...tiles.map((t) => t.bottom))) }
    const line = r(document.querySelector('.app > .host .host-line'))
    const hit = (a, z) => !!a && !!z && a.x < z.r && a.r > z.x && a.y < z.b && a.b > z.y
    const tileHit = line ? tiles.filter((t) => line.x < t.right && line.r > t.left && line.y < t.bottom && line.b > t.top).length : 0
    const garden = r(document.querySelector('.bea-garden'))
    const sign = r(document.querySelector('.bea-garden .garden-sign, .bea-garden [class*=sign], .garden-name'))
    return { line, tiles: tb, tileHit, garden, sign, lineOnGarden: hit(line, garden), lineOnSign: hit(line, sign), prog: r(document.querySelector('.progress-tag')), face: r(document.querySelector('.app > .host .host-face')), foot: r(document.querySelector('.app > .foot')), rail: r(document.querySelector('.app > .rail')), stage: r(document.querySelector('.stage')) }
  })
  console.log(w, 'fresh', JSON.stringify(await measure()))
  for (let i = 0; i < Number(process.env.TAPS ?? 12); i++) { const t = p.locator('#board g.cell').nth((i * 7) % 30); await t.tap().catch(() => {}); await p.waitForTimeout(150) }
  await p.waitForTimeout(800)
  console.log(w, 'tapped', JSON.stringify(await measure()))
  if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}-${w}.png` })
  await ctx.close()
}
await b.close()

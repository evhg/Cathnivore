// Item 966 probe: plays a hot-seat quick game to round 1's end and shoots Hollowell's turn beat by beat at P and D,
// logging each beat's start time, its kind (data-beat) and the counters. Usage: node scripts/cath-966-roundend.mjs <outdir> [P|D] [reduce]
import { chromium } from 'playwright'
const out = process.argv[2] ?? '.'
const only = process.argv[3]
const reduce = process.argv.includes('reduce')
const base = process.env.SITE_URL ?? 'http://localhost:4173'
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [tag, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]]) {
  if (only && only !== tag) continue
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, reducedMotion: reduce ? 'reduce' : 'no-preference', hasTouch: tag === 'P', isMobile: tag === 'P' })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('pageerror', String(e)))
  await page.goto(base + '/')
  await page.getByText('Quick Game').click()
  await page.getByLabel('Hot-seat (two humans)').check()
  await page.getByRole('button', { name: 'Start' }).click()
  // Plays to the next round end: answers hand-overs and a Squeeze's production choice, else grafts.
  const toRoundEnd = async () => {
    const playback = page.locator('.enemy-turn-playback')
    const ready = page.getByRole('button', { name: "I'm ready" })
    const choose = page.getByRole('button', { name: 'Choose Produce' })
    const graft = page.getByRole('button', { name: /^Graft:/ })
    for (let i = 0; i < 30; i++) {
      await playback.or(ready).or(choose).or(graft).first().waitFor()
      if (await playback.isVisible()) return
      if (await ready.isVisible()) await ready.click()
      else if (await choose.isVisible()) await choose.click()
      else {
        let last = ''
        for (let j = 0; j < 40; j++) { const r = await graft.boundingBox(); const n = r ? `${r.x|0},${r.y|0}` : ''; if (n && n === last) break; last = n; await page.waitForTimeout(60) }
        await graft.click({ force: true })
        await page.waitForTimeout(250)
      }
    }
  }
  // Round 1's end (no Squeeze yet) is skipped; round 2's is shot.
  await toRoundEnd()
  await page.locator('.enemy-turn-playback').click()
  await page.locator('.enemy-turn-playback').waitFor({ state: 'detached' })
  await page.evaluate(() => {
    const w = window
    w.__beats = []
    const t0 = performance.now()
    let last = ''
    const tick = () => {
      const pb = document.querySelector('.enemy-turn-playback')
      const now = pb ? (pb.querySelector('[data-ledger-step="now"]')?.textContent ?? 'reply') + '|' + (pb.getAttribute('data-beat') ?? '') : 'gone'
      const counters = ['trust', 'land'].map((m) => document.querySelector(`[data-meter="${m}"]`)?.getAttribute('aria-label')).join(' / ')
      const key = now + ' ' + counters
      if (key !== last) { w.__beats.push({ t: Math.round(performance.now() - t0), now, counters }); last = key }
      if (now !== 'gone' || w.__beats.length < 2) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await toRoundEnd()
  for (let i = 0; i < 5; i++) {
    await page.locator(`.enemy-turn-playback[data-beat-index="${i}"]`).waitFor().catch(() => {})
    await page.waitForTimeout(Number(process.env.AT ?? 420))
    await page.screenshot({ path: `${out}/${tag}-beat${i}.png` })
    console.log(tag, 'beat', i, JSON.stringify(await page.evaluate(() => {
      const svg = document.querySelector('.game svg.map'); if (!svg) return null
      const ids = (svg?.getAttribute('data-beat-zoom') ?? '').split(',').filter(Boolean)
      return { zoom: getComputedStyle(svg).scale, vars: ['--zoom-s','--zoom-dx','--zoom-x'].map((v) => svg.style.getPropertyValue(v)).join(' '), tr: getComputedStyle(svg).transitionDuration, beat: document.querySelector('.enemy-turn-playback')?.getAttribute('data-beat'), hexes: ids.map((id) => { const r = svg.querySelector(`.region-hex[data-region="${id}"] polygon`)?.getBoundingClientRect(); return r ? `${id} ${r.x | 0},${r.y | 0} ${r.width | 0}x${r.height | 0}` : id }) }
    })))
  }
  await page.waitForTimeout(3000)
  await page.screenshot({ path: `${out}/${tag}-after.png` })
  console.log(tag, JSON.stringify(await page.evaluate(() => window.__beats), null, 0))
  await ctx.close()
}
await browser.close()

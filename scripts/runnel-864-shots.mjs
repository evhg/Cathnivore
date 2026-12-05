// Plan item 864: the par sluice at 0 taps, partway, at par and past it, P and D (DARK=1 for the dark scheme).
//   npx tsx scripts/build-site.ts --only=runnel && npx vite preview --outDir dist-site --port 4194 &
//   node scripts/runnel-864-shots.mjs http://localhost:4194 <outdir>/<tag>
import { chromium } from '@playwright/test'
const [base, tag] = [process.argv[2], process.argv[3]]
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
for (const [n, w, h, touch] of [['P', 390, 844, true], ['D', 1440, 900, false]]) {
  if (process.env.ONLY && process.env.ONLY !== n) continue
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, colorScheme: process.env.DARK ? 'dark' : 'light' })
  const p = await ctx.newPage()
  await p.goto(`${base}/runnel/?nohelp`)
  await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('runnel:v1') ?? '{}'), version: 1, climbDone: true, seenHelp: true })))
  await p.goto(`${base}/runnel/?nohelp`)
  await p.waitForSelector('#board polygon.tile')
  await p.waitForTimeout(1200)
  const par = Number(await p.locator('#hud-par').textContent())
  const tile = p.locator('.tiles > g.cell:not(.spring):not(.stone):not(.fixed) polygon.tile').first()
  let taps = 0
  for (const want of [0, Math.round(par * 0.4), par, par + 3]) {
    while (taps < want) { await tile.click({ force: true }); taps++ }
    await p.waitForTimeout(400)
    const g = await p.evaluate(() => { const e = document.getElementById('par-gauge'); const r = e.getBoundingClientRect(); return { state: e.dataset.parState, label: e.getAttribute('aria-label'), box: [r.left, r.top, r.width, r.height].map(Math.round), hint: document.getElementById('hint')?.textContent } })
    console.log(n, want, JSON.stringify(g))
    await p.screenshot({ path: `${tag}-${n}-${want}.png` })
  }
  await ctx.close()
}
await b.close()

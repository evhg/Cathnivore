// Plan item 961 probe: Hedgerow's level briefing (act 2's card, where Cath briefs at half length) at D and P.
// Usage: SITE_URL=http://localhost:4190 node scripts/cath-961-brief.mjs <outdir> <tag>
import { chromium } from 'playwright'
const [dir, tag] = process.argv.slice(2)
const base = process.env.SITE_URL ?? 'http://localhost:4190'
const b = await chromium.launch()
for (const [name, w, h] of [['D', 1440, 900], ['Dt', 1440, 1000], ['P', 390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await p.goto(base + '/hedgerow/?2d')
  await p.evaluate((upto) => {
    const stars = {}, seenBefore = {}
    for (let i = 1; i <= upto; i++) { stars[String(i)] = 3; seenBefore[String(i)] = true }
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore, seen: {}, tips: {}, bank: {} }))
  }, +(process.env.UPTO ?? 10))
  await p.reload(); await p.waitForTimeout(2500)
  if (name === 'P') await p.locator('[data-level-card] .lcard-grip').click().catch(() => {})
  await p.waitForTimeout(800)
  const fig = await p.locator('.lcard-cath-fig svg').first().evaluate((e) => e.getAttribute('class')).catch(() => 'none')
  console.log(name, fig)
  await p.screenshot({ path: `${dir}/${tag}-brief-${name}.png` })
  await p.close()
}
await b.close()

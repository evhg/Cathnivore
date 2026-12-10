// Plan item 961 probe: Cathnivore's title (half) and setup (bust) Cath, and Hedgerow's dock bust, at P and D.
// Usage: SITE_URL=http://localhost:4190 node scripts/cath-961-busts.mjs <outdir> <tag>
import { chromium } from 'playwright'
const [dir, tag] = process.argv.slice(2)
const base = process.env.SITE_URL ?? 'http://localhost:4190'
const b = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const [name, w, h] of [['P', 390, 844], ['D', 1440, 900]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await p.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: ['fresh-meat'], tutorialDone: true })))
  await p.goto(base + '/cathnivore/?liveboard'); await p.waitForTimeout(2000)
  await p.screenshot({ path: `${dir}/${tag}-title-${name}.png` })
  const quick = p.getByRole('button', { name: /quick game/i }).first()
  if (await quick.count()) { await quick.click(); await p.waitForTimeout(1500); await p.screenshot({ path: `${dir}/${tag}-setup-${name}.png` }) }
  await p.close()
}
await b.close()

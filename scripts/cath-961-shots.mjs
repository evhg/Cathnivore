// Plan item 961 probe: the full-length Cath on the portfolio hero, Cathnivore's campaign screen and /games/ at P and D.
// Usage: SITE_URL=http://localhost:4190 node scripts/cath-961-shots.mjs <outdir> <tag>
import { chromium } from 'playwright'
const [dir, tag] = process.argv.slice(2)
const base = process.env.SITE_URL ?? 'http://localhost:4190'
const b = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const [name, w, h] of [['P', 390, 844], ['D', 1440, 900]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await p.goto(base + '/'); await p.waitForTimeout(1500)
  await p.screenshot({ path: `${dir}/${tag}-portfolio-${name}.png` })
  await p.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: ['fresh-meat'], tutorialDone: true })))
  await p.goto(base + '/cathnivore/'); await p.getByRole('button', { name: 'Campaign' }).click(); await p.mouse.move(2, 2); await p.waitForTimeout(1500)
  await p.screenshot({ path: `${dir}/${tag}-campaign-${name}.png` })
  await p.close()
}
await b.close()

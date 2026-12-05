// Plan item 857 probe: one wave on l27 with no towers, each vehicle held at a wear stage (100/50/25/10% in turn),
// shot in 2D and 3D at D. Needs a dist-site preview (SITE_URL, default :4180). Usage: node scripts/hedgerow-857-wear.mjs outDir
import { chromium } from 'playwright'
const base = process.env.SITE_URL ?? 'http://localhost:4180'
const out = process.argv[2] ?? '.'
const stars = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [String(i + 1), 3]))
const tips = Object.fromEntries('ambush boss-move bridge build down early hero knock neighbours neighbours-intro pie pie-ready pop post-uncovered rally rally-intro send showdown spec upgrade x5'.split(' ').map((k) => [k, true]))
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
const level = Number(process.env.LEVEL ?? 27)
for (const mode of (process.env.MODES ?? '2d,3d').split(',')) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const q = `sandbox=1${mode === '2d' ? '&2d' : ''}`
  await page.goto(`${base}/hedgerow/?${q}`)
  await page.evaluate(([s, t, l]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [l]: true }, seen: {}, tips: t })), [stars, tips, level])
  await page.goto(`${base}/hedgerow/?${q}&level=${level}`)
  await page.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 120_000 })
  await page.addStyleTag({ content: '#intro { display: none !important; }' })
  await page.evaluate(() => { const h = window.hedgerow, g = h.game(); g.wave = 6; h.sendWave(g, true); h.refresh() })
  const fr = [1, 0.5, 0.25, 0.1]
  for (let i = 0; i < (mode === '3d' ? 14 : 36); i++) {
    await page.evaluate((fr) => { const g = window.hedgerow.game(); g.enemies.forEach((e, k) => { const m = e.maxHp ?? e.hp; e.maxHp = m; e.hp = m * fr[k % fr.length] }) }, fr)
    await page.waitForTimeout(mode === '3d' ? 1500 : 500)
  }
  const info = await page.evaluate(() => window.hedgerow.game().enemies.map((e) => `${e.kind} ${Math.round(e.hp / e.maxHp * 100)}%`).join(', '))
  console.log(mode, info)
  await page.screenshot({ path: `${out}/wear-${mode}-D.png` })
  await page.close()
}
await browser.close()

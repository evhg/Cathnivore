// Plan item 931: Hedgerow's level-won screen, forced in the sandbox (2D), shot at P and D after its stars land.
// Usage: SITE_URL=http://localhost:4175 OUT=<dir> [LEVEL=27] node scripts/hedgerow-931-win.mjs
import { chromium } from '@playwright/test'
const base = process.env.SITE_URL ?? 'http://localhost:4175'
const out = process.env.OUT ?? 'e2e/screenshots/s931'
const lv = Number(process.env.LEVEL ?? 27)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [s, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]]) {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: 2, isMobile: s === 'P', hasTouch: s === 'P' })
  await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
  await p.evaluate((lv) => { const stars = Object.fromEntries(Array.from({ length: lv - 1 }, (_, i) => [String(i + 1), 3])); localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { [lv]: true }, seen: {}, tips: { all: true } })) }, lv)
  await p.goto(`${base}/hedgerow/?sandbox=1&2d&level=${lv}`)
  await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60_000 }); await p.waitForTimeout(1200)
  await p.evaluate((k) => { const g = window.hedgerow.game(); g.goodwill = Math.floor(g.maxGoodwill * k); g.phase = 'won' }, Number(process.env.KEPT ?? 1))
  await p.waitForTimeout(4500)
  console.log(s, JSON.stringify(await p.evaluate(() => {
    const d = document.querySelector('dialog[open], .dlg[open], #dlg-result')
    const r = d?.getBoundingClientRect()
    return { dlg: d ? [d.id || d.className, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height), d.open ?? null] : null, stars: [...document.querySelectorAll('.star.earned')].length }
  })))
  await p.screenshot({ path: `${out}/win-${s}.png` })
  await p.close()
}
await b.close()

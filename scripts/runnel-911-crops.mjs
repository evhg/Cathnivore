// Plan item 911: measure each dry field's crop against its hex (width share) at P and D, and shoot the board.
// Usage: BASE=http://localhost:4180 OUT=<dir> node scripts/runnel-911-crops.mjs
import { chromium } from '@playwright/test'
const base = process.env.BASE ?? 'http://localhost:4180'
const out = process.env.OUT ?? 'e2e/screenshots/s911'
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (const [s, vp] of [['P', { width: 390, height: 844 }], ['D', { width: 1440, height: 900 }]]) {
  const p = await browser.newPage({ viewport: vp, deviceScaleFactor: s === 'P' ? 2 : 1, colorScheme: process.env.DARK ? 'dark' : 'light' })
  await p.goto(`${base}/runnel/`)
  await p.evaluate(() => localStorage.setItem('runnel:v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('runnel:v1') ?? '{}'), version: 1, climbDone: true, seenHelp: true })))
  await p.goto(`${base}/runnel/${process.env.Q ?? ''}`); await p.waitForTimeout(2500)
  const rows = await p.evaluate(() => {
    const kinds = {}; for (const c of document.querySelectorAll('.cell')) { const k = c.classList[1]; kinds[k] = (kinds[k] ?? 0) + 1 }
    const fields = [...document.querySelectorAll('.cell.field')].map((c) => {
      const tile = Math.sqrt(3) * 50 * c.getScreenCTM().a; const k = c.querySelector('.crop')?.getBoundingClientRect()
      return k ? { kind: c.querySelector('.crop').classList[1].slice(5), wet: c.classList.contains('wet'), tile: Math.round(tile), crop: Math.round(k.width), h: Math.round(k.height), share: +(k.width / tile).toFixed(2) } : null
    }).filter(Boolean)
    return { kinds, fields }
  })
  const f = rows.fields, shares = f.map((r) => r.share)
  console.log(s, JSON.stringify(rows.kinds), 'fields', f.length, 'tile', f[0]?.tile, 'share min', Math.min(...shares), 'max', Math.max(...shares), JSON.stringify(Object.fromEntries(f.map((r) => [r.kind, r.share]))))
  await p.screenshot({ path: `${out}/board-${s}${process.env.DARK ? '-dark' : ''}.png` })
  await p.close()
}
await browser.close()

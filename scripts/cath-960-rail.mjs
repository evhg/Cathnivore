// Plan item 960 line 8 probe: round 1's left rail at D (the ledger's blank page). Resumes a round-1 save made by
// scripts/cath-889-ledger.mjs <dir> 1, and shoots the rail at 1440x900, 1280x800, 1024x768 and 1920x1080, measuring
// the gaps between the opening balance, the slate, Bea's foot and the rail's end. Usage: node scripts/cath-960-rail.mjs <dir> [dark]
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
const out = process.argv[2]
const scheme = process.argv[3] ?? 'light'
const save = fs.readFileSync(path.join(out, 'save-r1.json'), 'utf8')
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
for (const [w, h] of [[1440, 900], [1280, 800], [1024, 768], [1920, 1080]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, colorScheme: scheme })
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1') } }, ['cathnivore:save:v1', save])
  await page.goto('http://localhost:4173/')
  await page.getByRole('button', { name: /Continue|Resume/ }).first().click()
  await page.waitForTimeout(3000)
  const m = await page.evaluate(() => {
    const q = (s) => document.querySelector(s)
    const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom)] }
    const book = q('.actions-sheet .rail-book'), roll = q('.actions-sheet .round-ledger-roll'), slate = q('.actions-sheet .bea-slate'), foot = q('.actions-sheet .bea-foot'), next = book?.nextElementSibling
    const note = q('.actions-sheet .bea-note')
    return { book: r(book), roll: r(roll), slate: r(slate), foot: r(foot), next: r(next), notePx: note ? Math.round(note.getBoundingClientRect().height) : 0 }
  })
  const gaps = m.slate && m.roll && m.foot ? { aboveSlate: m.slate[0] - m.roll[1], belowSlate: m.foot[0] - m.slate[1], belowFoot: (m.book?.[1] ?? 0) - m.foot[1] } : null
  console.log(w, h, scheme, JSON.stringify(m), JSON.stringify(gaps))
  const box = await page.locator('.actions-sheet').boundingBox()
  if (box) await page.screenshot({ path: path.join(out, `rail-${w}-${scheme}.png`), clip: { x: box.x, y: Math.max(0, box.y + box.height * 0.4), width: box.width, height: box.height * 0.6 } })
  await page.close()
}
await browser.close()

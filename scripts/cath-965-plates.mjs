// Plan item 965 (bug 2): on the phone game board, the on-screen gaps between each sign (plate + status disc) and the
// next in its row, and each sign's distance from the board frame's edges. Needs a preview on :4173.
// Usage: node scripts/cath-965-plates.mjs [width] [height] [outPng]
import { chromium, devices } from 'playwright'
const [w, h, out] = [Number(process.argv[2] ?? 390), Number(process.argv[3] ?? 844), process.argv[4]]
const browser = await chromium.launch()
const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: h } })
const page = await ctx.newPage()
await page.goto('http://localhost:4173/')
await page.getByText('Quick Game').click()
await page.getByRole('button', { name: 'Start' }).click()
await page.locator('.map .region-sign').first().waitFor()
await page.waitForTimeout(2000)
const r = await page.evaluate(() => {
  const frame = document.querySelector('.map').parentElement.getBoundingClientRect()
  const signs = [...document.querySelectorAll('.map .region-sign')].map((s) => {
    const a = s.querySelector('.region-plaque').getBoundingClientRect()
    const d = s.querySelector('.region-status-disc')?.getBoundingClientRect() ?? a
    return { id: s.getAttribute('data-sign'), l: Math.min(a.left, d.left), r: Math.max(a.right, d.right), t: a.top, b: a.bottom, text: s.querySelector('.region-name').textContent }
  })
  const rows = {}
  for (const s of signs) (rows[Math.round(s.t / 20)] ??= []).push(s)
  const out = []
  for (const row of Object.values(rows)) {
    row.sort((a, b) => a.l - b.l)
    out.push(row.map((s, i) => `${s.text}[${s.l.toFixed(0)}-${s.r.toFixed(0)}]${i < row.length - 1 ? ` gap ${(row[i + 1].l - s.r).toFixed(1)}` : ''}`).join('  '))
    out.push(`  edges: left ${(row[0].l - frame.left).toFixed(1)}, right ${(frame.right - row.at(-1).r).toFixed(1)}`)
  }
  return out.join('\n') + `\nframe ${frame.left.toFixed(0)}-${frame.right.toFixed(0)}`
})
console.log(r)
if (out) await page.screenshot({ path: out })
await browser.close()

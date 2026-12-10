// Plan item 964: Bea's slate on the desktop rail, round 1 and after a few rounds (seed 7, 1440x900), plus the slate's
// drawn-content share in round 1. Needs a preview on :4173 (npx vite preview --port 4173). Usage: node scripts/cath-964-slate.mjs <outDir> [tag]
import { chromium } from 'playwright'
const out = process.argv[2] ?? '.'
const tag = process.argv[3] ?? 'shot'
const exe = process.env.PLAYWRIGHT_CHROMIUM_PATH
const browser = await chromium.launch(exe ? { executablePath: exe } : {})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto('http://localhost:4173/')
await page.getByText('Quick Game').click()
await page.locator('input[inputmode="numeric"]').waitFor({ state: 'attached' })
const adv = page.getByRole('button', { name: 'Advanced' })
if ((await adv.isVisible()) && (await adv.getAttribute('aria-expanded')) !== 'true') await adv.click()
await page.locator('input[inputmode="numeric"]').fill('7')
await page.getByRole('button', { name: 'Start' }).click()
await page.locator('.actions-sheet .bea-page').waitFor()
await page.waitForTimeout(1200)
await page.screenshot({ path: `${out}/${tag}-r1-D.png` })
await page.locator('.actions-sheet .bea-page').screenshot({ path: `${out}/${tag}-r1-slate.png` })
const fill = await page.locator('.actions-sheet .bea-chart').evaluate((svg) => {
  // share of the slate's inner area covered by drawn (non-slate) shapes' boxes, on a 40x20 grid
  const box = svg.getBoundingClientRect()
  const els = [...svg.querySelectorAll('*')].filter((e) => !e.classList.contains('bea-slate') && e instanceof SVGGraphicsElement && !(e instanceof SVGGElement))
  const rects = els.map((e) => e.getBoundingClientRect()).filter((r) => r.width + r.height > 0)
  let hit = 0
  const N = 40, M = 20
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const x = box.left + ((i + 0.5) / N) * box.width, y = box.top + ((j + 0.5) / M) * box.height
    if (rects.some((r) => x >= r.left - 2 && x <= r.right + 2 && y >= r.top - 2 && y <= r.bottom + 2)) hit++
  }
  // and on a coarse 10x6 grid of cells: a cell carries content when a drawn element's box crosses it
  let cells = 0
  for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) {
    const l = box.left + (i / 10) * box.width, r = l + box.width / 10, t = box.top + (j / 6) * box.height, b = t + box.height / 6
    if (rects.some((q) => q.right >= l && q.left <= r && q.bottom >= t && q.top <= b)) cells++
  }
  return [hit / (N * M), cells / 60]
})
console.log('round 1 drawn share (fine, 10x6 cells)', fill.map((f) => f.toFixed(2)).join(' '))
const strip = page.locator('.plan-strip')
for (let guard = 0; guard < 240; guard++) {
  const choose = page.getByRole('button', { name: /^Choose / }).first()
  if (await choose.isVisible().catch(() => false)) await choose.click({ timeout: 2000 }).catch(() => {})
  const graft = page.getByRole('button', { name: /^Graft:/ }).first()
  if (Number(await strip.getAttribute('data-round')) >= 4 && (await graft.isEnabled({ timeout: 300 }).catch(() => false))) break
  if (await graft.isEnabled({ timeout: 300 }).catch(() => false)) await graft.click({ timeout: 2000 }).catch(() => {})
  else await page.mouse.click(4, 4)
  await page.waitForTimeout(250)
}
await page.waitForTimeout(1500)
await page.screenshot({ path: `${out}/${tag}-r4-D.png` })
await page.locator('.actions-sheet .bea-page').screenshot({ path: `${out}/${tag}-r4-slate.png` })
await browser.close()

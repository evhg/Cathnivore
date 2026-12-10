// Plan item 936 probe: card-drag's Supply drag on seed 1 at the desktop project's size (needs dist/ on :4173): which
// card is under the press, the aim chip's text, and a shot over the hex.  node scripts/cath-936-drag.mjs <out-prefix>
import { chromium } from 'playwright'
const [out] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })
for (let run = 0; run < 4; run++) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  await p.goto('http://localhost:4173/cathnivore/')
  await p.getByText('Quick Game').click()
  await p.locator('input[inputmode="numeric"]').waitFor({ state: 'attached' })
  const adv = p.getByRole('button', { name: 'Advanced' })
  if ((await adv.isVisible()) && (await adv.getAttribute('aria-expanded')) !== 'true') await adv.click()
  await p.locator('input[inputmode="numeric"]').fill('1')
  await p.getByRole('button', { name: 'Start' }).click()
  await p.locator('.game').waitFor()
  const card = p.locator(':is(.actions, .table-hand) .action-card-draggable', { hasText: /Supply/ }).first()
  const from = await card.boundingBox()
  const fx = await card.evaluate((c, b) => { for (const f of [0.5, 0.35, 0.2, 0.1]) if (c.contains(document.elementFromPoint(b.x + b.width * f, b.y + b.height / 2))) return b.x + b.width * f; return b.x + b.width / 2 }, from)
  await p.mouse.move(fx, from.y + from.height / 2)
  const under = await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.action-item')?.textContent?.slice(0, 40), [fx, from.y + from.height / 2])
  await p.mouse.down(); await p.mouse.move(fx + 20, from.y - 30, { steps: 4 })
  const t = await p.locator('.region-hex.glow').first().locator('polygon').first().boundingBox()
  await p.mouse.move(t.x + t.width / 2, t.y + t.height / 2, { steps: 8 }); await p.waitForTimeout(500)
  const chip = await p.locator('.map .aim-chip text').allTextContents()
  console.log(run, JSON.stringify({ under, chip, glow: await p.locator('.region-hex.glow').count(), drag: await p.locator('.drag-ghost, [class*=drag]').first().textContent().catch(() => null) }))
  if (!chip.some((c) => /Outlet/.test(c))) await p.screenshot({ path: `${out}-${run}.png` })
  await p.mouse.up(); await p.close()
}
await b.close()

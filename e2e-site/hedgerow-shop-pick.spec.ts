import { expect, test } from '@playwright/test'

// Plan item 817: at a 1440x900 desktop the long rack's packets show the tower at 64 px, no shop text is under 13 px,
// and exactly one affordable packet is Cath's pick ([data-suggested], her why in its title); none when nothing is
// affordable. Level 34 (eleven towers, the four-to-a-row shelf) and 12 (the three-a-row rack), with a real purse.
const seed = (l: number) => {
  const stars: Record<number, number> = {}
  for (let i = 1; i < l; i++) stars[i] = 3
  return JSON.stringify({ version: 3, stars, seenBefore: { [l]: true }, tips: { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true } })
}
type W = { hedgerow: { game(): { marks: number }; refresh?(): void } }

for (const level of [34, 12])
test(`level ${level} at 1440x900: 64 px packet art, shop text 13 px+, one Cath pick`, async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1400, 'desktop rack')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/hedgerow/?sandbox=1&2d')
  await page.evaluate((s) => localStorage.setItem('hedgerow:v1', s), seed(level))
  await page.goto(`/hedgerow/?sandbox=1&2d&level=${level}`)
  await page.waitForFunction(() => !!(window as unknown as Partial<W>).hedgerow?.game(), null, { timeout: 30_000 })
  await page.evaluate(() => { const w = window as unknown as W; w.hedgerow.game().marks = 150; w.hedgerow.refresh?.() })
  await expect(page.locator('.tray .tray-tower').first()).toBeVisible()
  await expect(page.locator('.tray-tower[data-suggested]')).toHaveCount(1)
  const pick = page.locator('.tray-tower[data-suggested]')
  await expect(pick).toHaveAttribute('data-affordable', '')
  await expect(pick).toHaveAttribute('title', /Cath's pick: \S/)
  // Her sash reads "Cath's pick" on one line inside the packet, and the price tag hangs clear of it.
  await expect(pick.locator('.tray-suggest')).toHaveText("Cath's pick")
  const sash = await pick.evaluate((b) => {
    const box = (s: string) => b.querySelector<HTMLElement>(s)!.getBoundingClientRect()
    const t = box('.tray-suggest'), c = box('.build-cost'), p = b.getBoundingClientRect()
    const el = b.querySelector<HTMLElement>('.tray-suggest')!
    // Plan item 832: a 4 px gap, and no tag string running up into the sash (plan1204a: the two read as a collision)
    const loop = getComputedStyle(b.querySelector('.build-cost')!, '::after').content
    return { inside: t.left >= p.left - 0.5 && t.right <= p.right + 0.5 && t.top >= p.top - 0.5, oneLine: t.height < 24, fits: el.scrollWidth <= el.clientWidth + 1, clear: c.top >= t.bottom + 3.5 && (loop === 'none' || loop === 'normal') }
  })
  expect(sash).toEqual({ inside: true, oneLine: true, fits: true, clear: true })
  const r = await page.locator('.tray-wrap').evaluate((wrap) => {
    const icons = [...wrap.querySelectorAll<HTMLElement>('.tray-tower img.tray-icon')].map((i) => Math.min(i.getBoundingClientRect().width, i.getBoundingClientRect().height))
    const small: string[] = []
    for (const el of wrap.querySelectorAll<HTMLElement>('*')) {
      const text = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim())
      if (!text || !el.getClientRects().length) continue
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.opacity === '0') continue
      if (parseFloat(cs.fontSize) < 13) small.push(`${el.className} ${cs.fontSize}`)
    }
    return { icons, small }
  })
  expect(r.icons.length).toBeGreaterThanOrEqual(5)
  expect(Math.min(...r.icons)).toBeGreaterThanOrEqual(64)
  expect(r.small).toEqual([])
  // Nothing affordable: no pick.
  await page.evaluate(() => { const w = window as unknown as W; w.hedgerow.game().marks = 0; w.hedgerow.refresh?.() })
  await expect(page.locator('.tray-tower[data-suggested]')).toHaveCount(0)
})

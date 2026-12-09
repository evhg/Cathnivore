import { expect, test } from '@playwright/test'

// Plan item 935: on an upright phone the drawer's grip is a strip over the tray carrying the next round: each
// vehicle's picture (24 px+) and count (13 px+), without a tap; the field gives up 40 px or less for it, and a tap
// still pulls the round up.
for (const mode of ['2d', '3d'] as const) {
  test(`level 27 on a phone (${mode}): the next round's vehicles on the grip`, async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) >= 520, 'upright phone')
    await page.goto('/hedgerow/?sandbox=1&2d')
    await page.evaluate(() => {
      const stars: Record<string, number> = {}
      for (let i = 1; i < 27; i++) stars[String(i)] = 3
      localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { 27: true } }))
    })
    await page.goto(`/hedgerow/?sandbox=1&level=27${mode === '2d' ? '&2d' : ''}`)
    const grip = page.locator('.drawer-handle[data-convoy]')
    await expect(grip).toBeVisible({ timeout: 20_000 })
    const m = await page.evaluate(() => {
      const g = (window as unknown as { hedgerow: { game(): { wave: number; level: { waves: Array<Array<{ enemy: string; count: number }>> } } } }).hedgerow.game()
      const want: Record<string, number> = {}
      for (const gr of g.level.waves[g.wave]!) want[gr.enemy] = (want[gr.enemy] ?? 0) + gr.count
      const chips = [...document.querySelectorAll<HTMLElement>('.drawer-handle .grip-chip')].map((c) => {
        const icon = c.querySelector('.grip-icon')!.getBoundingClientRect()
        const n = c.querySelector<HTMLElement>('.grip-n')!
        return { kind: c.dataset.kind!, count: Number(c.dataset.count), text: n.textContent, icon: Math.min(icon.width, icon.height), size: parseFloat(getComputedStyle(n).fontSize) }
      })
      const got: Record<string, number> = {}
      for (const c of chips) got[c.kind] = (got[c.kind] ?? 0) + c.count
      const stage = () => document.querySelector('.stage')!.getBoundingClientRect().height
      const withStrip = stage()
      const play = document.querySelector('.play')!
      const room = play.hasAttribute('data-grip-convoy')
      play.removeAttribute('data-grip-convoy')
      const without = stage()
      play.toggleAttribute('data-grip-convoy', room)
      return { want, got, chips, room, lost: without - withStrip }
    })
    const s = JSON.stringify(m)
    expect(m.chips.length, s).toBeGreaterThan(0)
    expect(m.got, s).toEqual(m.want)
    for (const c of m.chips) {
      expect(c.text, s).toBe(`×${c.count}`)
      expect(c.icon, s).toBeGreaterThanOrEqual(24)
      expect(c.size, s).toBeGreaterThanOrEqual(13)
    }
    // 2D gives the strip its own room (the field refits 40 px or less shorter); 3D keeps its stage, the strip over
    // the field's foot as the round tab was
    expect(m.room, s).toBe(mode === '2d')
    if (m.room) expect(m.lost, s).toBeGreaterThan(0)
    expect(m.lost, s).toBeLessThanOrEqual(40)
    // a tap still opens the round, and the strip gives way to 'Hide round'
    await grip.click()
    await expect(page.locator('#panel.open .round-ticket')).toBeVisible()
    await expect(page.locator('.drawer-handle')).toHaveText(/Hide round/)
    await expect(page.locator('.drawer-handle .grip-convoy')).toHaveCount(0)
  })
}

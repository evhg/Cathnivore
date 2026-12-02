import { test, expect } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 794: at D the rail is the player's farm mat: one surface (the producer and actions frames joined edge to
// edge), at most two bordered panels inside it, the store counts 22 px tabular figures or more, the 'Saving for' card
// 160 px tall at most, the player's own stall row whole (it scrolled, cut, inside 88 px), the partner's name clear of
// their slot row, and Undo reachable from the keyboard.
for (const [width, height] of [[1440, 900], [1280, 800]] as const)
  test(`the desktop rail is one farm mat (${width}x${height})`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-chromium', 'the desktop rail')
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await fillSeed(page, '7')
    await page.getByRole('button', { name: 'Start' }).click()
    await page.mouse.move(2, 2)
    await expect(page.locator('.desktop-col-left .producer-sheet')).toBeVisible()
    // the player's turn, its Saving-for card on the mat
    await page.waitForFunction(() => [...document.querySelectorAll('.desktop-col-left .goal-feature')].some((e) => e.getClientRects().length), null, { timeout: 20_000 })
    await page.waitForTimeout(600)
    const m = await page.evaluate(() => {
      const rail = document.querySelector('.desktop-col-left')!
      const top = rail.querySelector('.producer-sheet')!.getBoundingClientRect()
      const bottom = rail.querySelector('.actions-sheet')!.getBoundingClientRect()
      // bordered panels: anything inside the mat (not a control, not a card or token) with a drawn border
      const bordered: string[] = []
      for (const e of rail.querySelectorAll<HTMLElement>('.producer-sheet *, .actions-sheet *')) {
        if (e.closest('button, svg, .action-item, .goal-feature, .stall-item, .farm-stall, .tooltip-trigger')) continue
        const r = e.getBoundingClientRect()
        if (r.width < 120 || r.height < 40) continue
        const cs = getComputedStyle(e)
        if (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none') bordered.push(e.className)
      }
      const counts = [...rail.querySelectorAll<HTMLElement>('.player-mat .ledger-value')].map((e) => ({
        fs: parseFloat(getComputedStyle(e).fontSize),
        tab: getComputedStyle(e).fontVariantNumeric,
      }))
      const goal = [...rail.querySelectorAll('.goal-feature')].find((e) => e.getClientRects().length)
      const farm = rail.querySelector('.farm-inline') as HTMLElement | null
      const name = rail.querySelector('.partner-mat-name')?.getBoundingClientRect()
      const slots = [...rail.querySelectorAll('.partner-slot')].map((e) => e.getBoundingClientRect())
      return {
        gap: bottom.top - top.bottom,
        sameWidth: Math.abs(top.width - bottom.width) < 1,
        topBorderOfBottom: getComputedStyle(rail.querySelector('.actions-sheet')!).borderTopWidth,
        bordered,
        counts,
        goalH: goal ? goal.getBoundingClientRect().height : 0,
        farmCut: farm ? farm.scrollHeight - farm.clientHeight : 0,
        nameHitsSlot: !!name && slots.some((s) => s.width > 0 && s.left < name.right - 0.5 && s.right > name.left && s.top < name.bottom && s.bottom > name.top),
      }
    })
    expect(Math.abs(m.gap), 'the two halves meet edge to edge').toBeLessThan(1)
    expect(m.sameWidth).toBe(true)
    expect(m.topBorderOfBottom).toBe('0px')
    expect(m.bordered.length, m.bordered.join(' | ')).toBeLessThanOrEqual(2)
    expect(m.counts.length).toBe(3)
    for (const c of m.counts) {
      expect(c.fs).toBeGreaterThanOrEqual(22)
      expect(c.tab).toContain('tabular-nums')
    }
    expect(m.goalH).toBeGreaterThan(0)
    expect(m.goalH).toBeLessThanOrEqual(160)
    expect(m.farmCut, 'the farm rows stand whole').toBeLessThanOrEqual(1)
    expect(m.nameHitsSlot).toBe(false)

    // Undo by keyboard: after a move (Graft is always legal), Tab reaches it
    await page.getByRole('button', { name: /^Graft:/ }).dispatchEvent('click')
    await expect(page.locator('.desktop-col-left .rail-undo')).toBeEnabled({ timeout: 10_000 })
    await page.locator('body').focus()
    let reached = false
    for (let i = 0; i < 80 && !reached; i++) {
      await page.keyboard.press('Tab')
      reached = await page.evaluate(() => document.activeElement?.classList.contains('rail-undo') ?? false)
    }
    expect(reached).toBe(true)
  })

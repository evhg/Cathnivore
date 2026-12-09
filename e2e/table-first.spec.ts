import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 940 slice 1: a tall upright phone is table-first. The board's frame is 560 px tall or more (the goods stand
// on the counter's middle, so their row under it is gone), the region names are 14 px or more, Cath's line is a bubble
// that folds itself away within 5 s (then nothing of hers or the goods' lies on a hex), and the hand is still reached
// by keyboard. `?talkfade` turns the fold on under webdriver.
for (const scheme of ['light', 'dark'] as const) {
  test(`the phone table is table-first, and her line folds away within 5 s (${scheme})`, async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'the upright phone')
    await page.emulateMedia({ colorScheme: scheme })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/?talkfade')
    await page.getByText('Quick Game').click()
    await fillSeed(page, '7')
    await page.getByRole('button', { name: 'Start' }).click()
    const dock = page.locator('.cath-dock[data-table-first]')
    await expect(dock).toBeVisible()
    const line = dock.locator('.cath-dock-line')
    await expect(line).toBeVisible()
    await expect(line).toHaveAttribute('role', 'status')

    const frame = (await page.locator('.map-wrap').boundingBox())!
    expect(frame.height).toBeGreaterThanOrEqual(560)
    // the names' size on screen: the font size in the map's units times the map's scale
    const names = await page.locator('.map .region-name').evaluateAll((els) =>
      els.map((e) => {
        const svg = (e as SVGTextElement).ownerSVGElement!
        return parseFloat(getComputedStyle(e).fontSize) * (svg.getScreenCTM()?.a ?? 1)
      }),
    )
    expect(names.length).toBeGreaterThanOrEqual(7)
    for (const size of names) expect(size).toBeGreaterThanOrEqual(14)
    // the goods stand on the counter: three chips inside it, none in the tray
    await expect(page.locator('.action-tray .active-producer')).toHaveCount(0)
    const d = (await dock.boundingBox())!
    const chips = dock.locator('.active-producer .ledger-chip')
    await expect(chips).toHaveCount(3)
    for (const chip of await chips.all()) {
      const c = (await chip.boundingBox())!
      expect(c.y).toBeGreaterThanOrEqual(d.y - 1)
      expect(c.y + c.height).toBeLessThanOrEqual(d.y + d.height + 1)
    }
    const axe = await new AxeBuilder({ page }).include('.cath-dock').withRules(['color-contrast']).analyze()
    expect(axe.violations.flatMap((v) => v.nodes.map((n) => n.target.join(' ')))).toEqual([])

    // her line goes within 5 s; then the counter is the only thing below the board, and it meets no hex
    await expect(dock).toHaveAttribute('data-folded', '', { timeout: 5000 })
    await expect(line).toBeHidden()
    let hexFoot = 0
    for (const hex of await page.locator('.region-hex polygon').all()) {
      const h = (await hex.boundingBox())!
      hexFoot = Math.max(hexFoot, h.y + h.height)
    }
    expect(d.y).toBeGreaterThanOrEqual(hexFoot)
    // a tap on her brings it back
    await dock.locator('.cath-dock-btn').click()
    await expect(line).toBeVisible()

    // the hand is reached by keyboard
    let inHand = false
    for (let i = 0; i < 80 && !inHand; i++) {
      await page.keyboard.press('Tab')
      inHand = await page.evaluate(() => !!document.activeElement?.closest('.action-tray .actions'))
    }
    expect(inHand).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(844)
  })
}

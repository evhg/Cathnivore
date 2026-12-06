import { expect, test } from '@playwright/test'

// Plan item 893: on a phone the Setup's stage board opens full size on a tap, where every map's region names read at
// 12 px or more (the wide Long Coast set them at 9 px in a 360x780 stage); Close and Esc put it away. D has no stage.
const names = (s: string) => {
  let min = 99
  for (const t of document.querySelectorAll(s)) {
    if (!/[A-Za-z]{3}/.test(t.textContent ?? '') || !t.getBoundingClientRect().width) continue
    const ctm = (t as SVGTextElement).getScreenCTM()
    min = Math.min(min, parseFloat(getComputedStyle(t).fontSize) * (ctm ? Math.hypot(ctm.a, ctm.b) : 1))
  }
  return min
}
test('a phone opens the setup board full size, its names at 12 px or more on every map', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the stage board is the phone layout')
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.locator('.setup-dot').nth(1).click()
  for (let k = 0; k < 3; k++) {
    const map = await page.locator('.map-stage-name').textContent()
    await page.locator('.setup-board-zoom').click()
    const dlg = page.getByRole('dialog', { name: /full size/ })
    await expect(dlg).toBeVisible()
    expect(await page.evaluate(names, '.board-zoom .opening-preview svg text'), `${map}`).toBeGreaterThanOrEqual(12)
    if (k === 1) {
      await page.keyboard.press('Escape')
    } else await dlg.getByRole('button', { name: 'Close' }).click()
    await expect(page.locator('.board-zoom')).toHaveCount(0)
    await page.getByRole('button', { name: 'Next map' }).click()
    await page.waitForTimeout(400)
  }
})

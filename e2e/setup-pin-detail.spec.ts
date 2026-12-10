import { expect, test } from '@playwright/test'

// Plan item 972 (was item 882's list of the market's weeks under the pins): at 1440x900 step 3's column ends in Cath's
// pins as 72 px badges and one note card for the pin under the pointer or focus (this week's when none is), with no
// tall empty band under it; at 1280x800 the note shows only while a pin is pointed at or focused. Every pin is
// reachable by keyboard.
test('the pins explain themselves on hover and focus, filling the tall column', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-chromium', 'the desktop Setup')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await expect(page.locator('.pin-weeks')).toHaveCount(0)
  const tin = page.locator('.setup-table .pin-tin')
  const detail = tin.locator('.pin-detail')
  await expect(detail).toBeVisible()
  await expect(detail).toHaveAttribute('data-week', 'true')
  await expect(detail).toContainText('(this one)')
  const m = await page.evaluate(() => {
    const col = document.querySelector('.setup-table .pin-tin')!.closest('.setup-step')!.getBoundingClientRect()
    const tin = document.querySelector('.setup-table .pin-tin')!.getBoundingClientRect()
    const pin = document.querySelector('.setup-table .pin-tin svg')!.getBoundingClientRect()
    const fs = parseFloat(getComputedStyle(document.querySelector('.setup-table .pin-detail span')!).fontSize)
    return { band: col.bottom - tin.bottom, over: tin.bottom - col.bottom, pin: pin.width, fs }
  })
  expect(m.band, 'empty band under the tin').toBeLessThan(60)
  expect(m.over, 'the tin inside its column').toBeLessThanOrEqual(0)
  expect(m.pin, 'pin badge').toBeGreaterThanOrEqual(64)
  expect(m.fs).toBeGreaterThanOrEqual(13)
  // keyboard: each pin takes focus and the note follows it
  const pins = tin.locator('li')
  await pins.nth(2).focus()
  await expect(detail).toContainText('Great Glut')
  await pins.nth(0).hover()
  await expect(detail).toContainText('Harvest Festival')
  for (const li of await pins.all()) expect(await li.getAttribute('tabindex')).toBe('0')
})

test('at 1280x800 the pin note floats only while a pin is pointed at', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-chromium', 'the desktop Setup')
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await page.getByText('Quick Game').click()
  const tin = page.locator('.setup-table .pin-tin')
  const detail = tin.locator('.pin-detail')
  await expect(tin).toBeVisible()
  await expect(detail).toBeHidden()
  await tin.locator('li').nth(2).hover()
  await expect(detail).toBeVisible()
  await expect(detail).toContainText('Pasture & Crop')
  const [d, t] = [(await detail.boundingBox())!, (await tin.locator('ul').boundingBox())!]
  expect(d.y + d.height, 'the note above the ribbon').toBeLessThanOrEqual(t.y)
  await page.mouse.move(5, 5)
  await expect(detail).toBeHidden()
})

import { expect, test } from '@playwright/test'

type Front = { cathodeFront?: { ready: boolean } }

// Plan item 943: shut on an upright phone, The List is a pinned string of whole small prints: all five there to swipe,
// each print 96 px wide or more with its name (or the withheld bar) whole, off the index card; open, the full prints.
test('the shut List on an upright phone is five whole prints on the string', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'the upright phone poster')
  test.setTimeout(200_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?front=title&shot&t=8&quality=phone')
  await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
  await expect(page.locator('#screen-title.is-poster')).toHaveCount(1)
  const m = await page.evaluate(() => {
    const menu = document.getElementById('menu')!.getBoundingClientRect()
    return [...document.querySelectorAll<HTMLElement>('#the-list-wall .mug')].map((mug) => {
      const r = mug.getBoundingClientRect()
      const name = mug.querySelector<HTMLElement>('.mug-name')!
      const list = document.querySelector<HTMLElement>('.the-list')!
      const clip = getComputedStyle(list).clipPath
      return { w: r.width, top: r.top, bottom: r.bottom, menuTop: menu.top, whole: name.scrollWidth <= name.clientWidth + 1 && name.scrollHeight <= name.clientHeight + 1, rumour: getComputedStyle(mug.querySelector('.rumour')!).display, clip }
    })
  })
  const s = JSON.stringify(m)
  expect(m.length, s).toBe(5)
  for (const p of m) {
    expect(p.w, s).toBeGreaterThanOrEqual(96)
    expect(p.whole, s).toBe(true)
    expect(p.rumour, s).toBe('none')
    // the print stands whole above the index card
    expect(p.bottom, s).toBeLessThanOrEqual(p.menuTop + 1)
  }
  // open, the drawer shows the full prints with Cath's lines
  await page.locator('#drawer-pull').click()
  await expect(page.locator('#screen-title.is-drawer')).toHaveCount(1)
  await expect.poll(() => page.locator('#the-list-wall .mug .rumour').first().evaluate((e) => getComputedStyle(e).display)).not.toBe('none')
  // each print says who (or 'Withheld') and where, for a screen reader
  for (const label of await page.locator('#the-list-wall .mug').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''))) {
    expect(label).toMatch(/^[^,]+, [^,]+, /)
  }
  await expect(page.locator('#the-list-wall .mug.is-sealed').first()).toHaveAttribute('aria-label', /^Withheld, /)
  // Escape shuts the drawer (not the title) and the pull has the focus back
  await page.keyboard.press('Escape')
  await expect(page.locator('#screen-title.is-drawer')).toHaveCount(0)
  await expect(page.locator('#screen-title')).toBeVisible()
  await expect(page.locator('#drawer-pull')).toBeFocused()
})

// Plan item 944 lines 6 and 8: on the upright phone poster the subline sits on one even band of shade (a radial pool
// thinned out at its ends, over the sign's letters), and the small row's rules join into one line (no orphan rules).
test('the phone poster subline sits on a band, the small row is one ruled line', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'the upright phone poster')
  test.setTimeout(200_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?front=title&shot&t=8&quality=phone')
  await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
  await expect(page.locator('#screen-title.is-poster')).toHaveCount(1)
  const m = await page.evaluate(() => {
    const sub = document.getElementById('title-sub')!
    const row = ['btn-cases', 'btn-settings', 'btn-credits'].map((id) => {
      const e = document.getElementById(id)!
      return { left: e.offsetLeft, right: e.offsetLeft + e.offsetWidth, border: parseFloat(getComputedStyle(e).borderTopWidth) }
    })
    return { bg: getComputedStyle(sub).backgroundImage, row }
  })
  const s = JSON.stringify(m)
  expect(m.bg, s).toMatch(/^linear-gradient/)
  expect(m.bg, s).not.toMatch(/radial/)
  for (const c of m.row) expect(c.border, s).toBeGreaterThan(0)
  for (let i = 1; i < m.row.length; i++) expect(Math.abs(m.row[i]!.left - m.row[i - 1]!.right), s).toBeLessThanOrEqual(1)
})

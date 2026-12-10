import { openPapers } from './papers'
import { test, expect } from '@playwright/test'

// SPEC 10.5: "Every game term ... is explained in the rules reference and in a tap or hover tooltip."
// Covers the topbar's Public Trust/Lost Land/Rift tooltips, the bounded slice of terms wired up so far
// (see DECISIONS.md for the still-open action-button/map-legend terms).
//
// `dispatchEvent('click')` rather than `.click()`/`.tap()`: a real mouse `.click()` first fires
// `mouseenter` (the desktop-chromium project has no touch support so `.tap()` isn't available there
// either), which is a separate, hover-driven way this component also opens the same tooltip (see
// Tooltip.tsx) — dispatching the click event directly exercises the tap/click path in isolation on every
// project, phone and desktop alike.
test('tapping a topbar term shows its tooltip, and tapping again hides it', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game').waitFor()

  const trigger = page.locator('.tooltip-trigger-button', { hasText: 'Rift' })
  await expect(trigger).toBeVisible()
  await expect(page.locator('.tooltip-popover')).toHaveCount(0)

  await trigger.dispatchEvent('click')
  const popover = page.locator('.tooltip-popover')
  await expect(popover).toBeVisible()
  await expect(popover).toContainText('Cracks')

  await trigger.dispatchEvent('click')
  await expect(popover).toHaveCount(0)
})

test('the plan-strip cards have their own "?" tooltip, separate from the tap-to-highlight button', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game').waitFor()
  await openPapers(page)

  const info = page.locator('.plan-strip-item .tooltip-trigger-button', { hasText: '?' }).first()
  await expect(info).toBeVisible()
  await info.dispatchEvent('click')
  await expect(page.locator('.tooltip-popover')).toBeVisible()

  // Tapping the highlight button in the same item is a separate gesture and must not be swallowed by the
  // tooltip trigger sitting right next to it (SPEC 10.2's highlight behaviour still works).
  const highlightButton = page.locator('.plan-strip-item').first().locator('button').first()
  await highlightButton.click()
  await expect(highlightButton).toHaveAttribute('aria-pressed', 'true')
})

test('an action button has its own "?" tooltip, separate from taking the action', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game').waitFor()

  // By its own "?" (an Invest card can read 'Grafts +1 Mark', so a text match on 'Graft' finds two cards).
  const graftItem = page.locator('.action-item').filter({ has: page.getByRole('button', { name: 'What is Graft?' }) })
  const info = graftItem.locator('.tooltip-trigger-button')
  await expect(info).toBeVisible()
  await info.dispatchEvent('click')
  const popover = page.locator('.tooltip-popover')
  await expect(popover).toBeVisible()
  await expect(popover).toContainText('Always legal')

  // Dismiss before checking the action button underneath still works on its own, unaffected by the
  // tooltip trigger sitting right next to it.
  await info.dispatchEvent('click')
  await expect(popover).toHaveCount(0)
  const actionsLeftBefore = await page.locator('.active-producer').textContent()
  await graftItem.locator('button').first().click()
  await expect(page.locator('.active-producer')).not.toHaveText(actionsLeftBefore ?? '')
})

test('the map legend explains Outlet/Buyout/Doubt on tap', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game').waitFor()

  // AAA UI M4: the legend folds into the "i" map key at the map's corner (aaa-ui.md, Cathnivore table).
  await page.getByLabel('Map key').click()
  const outletTrigger = page.locator('.map-legend-item', { hasText: 'Outlet' }).locator('.tooltip-trigger-button')
  await expect(outletTrigger).toBeVisible()
  await outletTrigger.dispatchEvent('click')
  const popover = page.locator('.tooltip-popover')
  await expect(popover).toBeVisible()
  await expect(popover).toContainText('Hollowell')
})

// Regression test: SPEC 11.4 gate 8 caught the legend's Outlet/Buyout/Doubt icons rendering as
// unrecognisable slivers in a screenshot taken right after the game screen mounted. Cause: those icons
// reuse `.enemy-piece`, which carries a 200ms map-piece "delivery" entrance animation, and the screenshot
// landed on its 0% frame (translateX(18px), opacity 0) — shifting most of the icon's shape out of its
// compact legend viewBox. The legend is a static key, not a delivered piece, so it must never animate.
test('the map legend icons never carry the piece-delivery animation', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game').waitFor()

  const animationNames = await page.locator('.map-legend-icon .enemy-piece').evaluateAll((els) =>
    els.map((el) => getComputedStyle(el).animationName),
  )
  expect(animationNames.length).toBeGreaterThan(0)
  for (const name of animationNames) expect(name).toBe('none')
})

test('clicking outside a tooltip dismisses it', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game').waitFor()

  await page.locator('.tooltip-trigger-button', { hasText: 'Trust' }).dispatchEvent('click')
  await expect(page.locator('.tooltip-popover')).toBeVisible()

  await page.locator('.map-wrap').click()
  await expect(page.locator('.tooltip-popover')).toHaveCount(0)
})

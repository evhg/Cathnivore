import { expect, test, type Page } from '@playwright/test'

// Plan item 934: a player with no daily solved gets a three-step coach on today's board: a ring (64 px+, 3:1+ on its
// tile) round the tile by the spring within 1 s, then 'hold to pin', then reach a field with the bar lit; Cath's line
// differs at each step, and after a reload the coach is gone. ('?coach': under webdriver it runs only when asked.)
const fresh = (page: Page) =>
  page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1')
      localStorage.setItem('runnel:v1', JSON.stringify({ version: 1, daily: {}, practice: {}, results: {}, bestPractice: {}, practiceSolved: 0, seenHelp: true, climbDone: true }))
    }
  })
const line = (page: Page) => page.evaluate(() => (document.getElementById('host-line')?.textContent ?? '').trim())
const target = (page: Page) => page.locator('#board .tiles > g.cell.lesson-target')

test('the first-day coach walks turn, pin and a field, then stays gone', async ({ page }) => {
  test.setTimeout(90_000)
  await page.clock.setFixedTime(new Date('2026-12-09T10:00:00Z'))
  await fresh(page)
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => ((window as unknown as { domAt: number }).domAt = performance.now()))
    new MutationObserver((_, o) => {
      if (!document.getElementById('coach-ring')) return
      ;(window as unknown as { ringAt: number }).ringAt = performance.now()
      o.disconnect()
    }).observe(document, { childList: true, subtree: true })
  })
  await page.goto('/runnel/?nohelp&coach')
  const ring = page.locator('#coach-ring')
  await expect(ring).toBeVisible({ timeout: 5_000 })
  const late = await page.evaluate(() => { const w = window as unknown as { ringAt: number; domAt: number }; return w.ringAt - w.domAt })
  expect(late, 'ring within a second of the page loading').toBeLessThan(1_000)
  await expect(page.locator('body')).toHaveAttribute('data-coach', '1')
  const m = await ring.evaluate((e) => {
    const r = e.getBoundingClientRect()
    return { w: r.width, border: getComputedStyle(e).borderTopColor }
  })
  expect(m.w).toBeGreaterThanOrEqual(64)
  // the ring's ink against the tile's face
  const tileFill = await target(page).locator('polygon.tile').evaluate((e) => getComputedStyle(e).fill)
  const lum = (c: string) => {
    const v = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map((x) => (c.startsWith('color(') ? x : x / 255))
    const l = v.map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
    return 0.2126 * l[0]! + 0.7152 * l[1]! + 0.0722 * l[2]!
  }
  const [a, b] = [lum(m.border), lum(tileFill)].sort((x, y) => y - x)
  expect((a! + 0.05) / (b! + 0.05), `${m.border} on ${tileFill}`).toBeGreaterThanOrEqual(3)
  const lines = [await line(page)]
  // Step 1: turn the ringed tile until the water moves on.
  for (let i = 0; i < 6 && (await page.locator('body').getAttribute('data-coach')) === '1'; i++) {
    await target(page).locator('polygon.tile').click({ force: true })
    await page.waitForTimeout(150)
  }
  await expect(page.locator('body')).toHaveAttribute('data-coach', /[23]/)
  if ((await page.locator('body').getAttribute('data-coach')) === '2') {
    lines.push(await line(page))
    // Step 2: hold the ringed tile to pin it.
    const box = (await target(page).locator('polygon.tile').boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(800)
    await page.mouse.up()
    // (on to step 3, or done at once when the water already reaches a field)
    await expect.poll(() => page.locator('body').getAttribute('data-coach')).not.toBe('2')
  }
  if ((await page.locator('body').getAttribute('data-coach')) === '3') {
    lines.push(await line(page))
    await expect(page.locator('.progress-tag')).toBeVisible()
  }
  // Step 3: reach a field. Drive the solution's turns on the frontier until a field is wet.
  for (let i = 0; i < 40 && (await page.locator('body').getAttribute('data-coach')) === '3'; i++) {
    if (!(await target(page).count())) break
    await target(page).locator('polygon.tile').click({ force: true })
    await page.waitForTimeout(120)
  }
  await expect(page.locator('body')).not.toHaveAttribute('data-coach', /./)
  await expect(ring).toHaveCount(0)
  lines.push(await line(page))
  expect(new Set(lines).size, lines.join(' | ')).toBe(lines.length)
  expect(lines.join(' ')).not.toContain('You know the drill')
  await page.screenshot({ path: `e2e/screenshots/runnel-coach-done-${page.viewportSize()!.width}.png` })
  await page.reload()
  await page.waitForTimeout(1_500)
  await expect(page.locator('#coach-ring')).toHaveCount(0)
  await expect(page.locator('body')).not.toHaveAttribute('data-coach', /./)
})

// Plan item 934: on a board where the first turn reaches no field (2026-12-11's daily), the third step rings the next
// tile and lights 'Fields watered' until the water reaches one.
test('the third step lights the fields bar and ends at the first field', async ({ page }) => {
  test.setTimeout(90_000)
  await page.clock.setFixedTime(new Date('2026-12-11T10:00:00Z'))
  await fresh(page)
  await page.goto('/runnel/?nohelp&coach')
  await expect(page.locator('#coach-ring')).toBeVisible({ timeout: 5_000 })
  const step = () => page.locator('body').getAttribute('data-coach')
  for (let i = 0; i < 6 && (await step()) === '1'; i++) {
    await target(page).locator('polygon.tile').click({ force: true })
    await page.waitForTimeout(150)
  }
  expect(await step()).toBe('2')
  const box = (await target(page).locator('polygon.tile').boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(800)
  await page.mouse.up()
  await expect(page.locator('body')).toHaveAttribute('data-coach', '3')
  await expect(page.locator('#host-line')).toContainText('Fields watered')
  const glow = await page.locator('.progress-tag').evaluate((e) => getComputedStyle(e).boxShadow)
  expect(glow).not.toBe('none')
  await expect(page.locator('#coach-ring')).toBeVisible()
  for (let i = 0; i < 60 && (await step()) === '3'; i++) {
    if (!(await target(page).count())) break
    await target(page).locator('polygon.tile').click({ force: true })
    await page.waitForTimeout(120)
  }
  await expect(page.locator('body')).not.toHaveAttribute('data-coach', /./)
  expect(Number((await page.locator('#progress-count').textContent())!.split('/')[0])).toBeGreaterThanOrEqual(1)
  await page.screenshot({ path: `e2e/screenshots/runnel-coach-field-${page.viewportSize()!.width}.png` })
})

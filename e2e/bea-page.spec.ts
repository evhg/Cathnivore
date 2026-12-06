import { expect, test, type Page } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 889: Bea's crayon page fills in as the game runs (it replaced the ledger's wireframe stall and its
// 'Takings to come' note). After round 3 each line has a point per round's end (4+ with the opening), the caption is
// 14 px+ and AA on the page, no placeholder text is left, and a round's strokes draw on in 400-900 ms (a fade under
// reduced motion). D shows it at the ledger's foot; the phone opens its Log sheet on it.

async function playTo(page: Page, round: number) {
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await fillSeed(page, '7')
  await page.getByRole('button', { name: 'Start' }).click()
  const strip = page.locator('.plan-strip')
  await expect(strip).toHaveAttribute('data-round', '1')
  for (let guard = 0; guard < 240; guard++) {
    // a Squeeze on her home region asks which production to lower
    const choose = page.getByRole('button', { name: /^Choose / }).first()
    if (await choose.isVisible().catch(() => false)) await choose.click({ timeout: 2000 }).catch(() => {})
    const graft = page.getByRole('button', { name: /^Graft:/ }).first()
    // there, and the player's turn is back (Hollowell's turn card no longer holds the rail)
    if (Number(await strip.getAttribute('data-round')) >= round) {
      if (await graft.isEnabled({ timeout: 300 }).catch(() => false)) return
      await page.mouse.click(4, 4)
      await page.waitForTimeout(250)
      continue
    }
    if (await graft.isEnabled({ timeout: 300 }).catch(() => false)) await graft.click({ timeout: 2000 }).catch(() => {})
    else await page.mouse.click(4, 4) // skip the partner's and Hollowell's turns
    await page.waitForTimeout(250)
  }
  throw new Error(`never reached round ${round}`)
}

/** The caption's size, its contrast on the first opaque background behind it, and its text. */
const readCaption = (page: Page, sel: string) =>
  page.locator(sel).evaluate((el) => {
    const rgb = (c: string) => {
      const n = (c.replace(/^color\(srgb/, '').match(/[\d.]+/g) ?? []).slice(0, 4).map(Number)
      return c.startsWith('color(') ? [...n.slice(0, 3).map((v) => v * 255), n[3] ?? 1] : [n[0]!, n[1]!, n[2]!, n[3] ?? 1]
    }
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!)
    }
    let bg = [255, 255, 255]
    for (let e: Element | null = el; e; e = e.parentElement) {
      const c = rgb(getComputedStyle(e).backgroundColor)
      if (c[3]! > 0.9) {
        bg = c
        break
      }
    }
    const fg = rgb(getComputedStyle(el).color)
    const [a, b] = [lum(fg), lum(bg)]
    return { font: parseFloat(getComputedStyle(el).fontSize), ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), text: el.textContent ?? '' }
  })

test('Bea fills in her page as the rounds go', async ({ page }, testInfo) => {
  test.setTimeout(240_000)
  const phone = testInfo.project.name === 'phone'
  const root = phone ? '.sheet.log-sheet .bea-page' : '.actions-sheet .bea-page'
  const openPage = async () => {
    if (phone) {
      await page.getByRole('button', { name: /^Log/i }).first().click()
      await expect(page.locator(root)).toBeVisible()
    }
  }
  if (!phone) await page.setViewportSize({ width: 1440, height: 900 })
  await playTo(page, 4)
  await page.waitForTimeout(1500)
  await openPage()
  const bea = page.locator(root)
  await expect(bea).toBeVisible()
  // (the round strip trails the engine while a turn plays out, so the game may be a round further on)
  await expect(bea).toHaveAttribute('data-rounds', /^[3-9]$/)
  const played = Number(await bea.getAttribute('data-rounds'))
  for (const line of ['trust', 'land']) expect(await bea.locator(`.bea-line[data-line="${line}"] .bea-dot`).count(), `${line} points`).toBe(played + 1)
  const cap = await readCaption(page, `${root} .bea-caption`)
  expect(cap.text).toMatch(new RegExp(`^(Round ${played}: |We won!)`))
  expect(cap.font).toBeGreaterThanOrEqual(14)
  expect(cap.ratio).toBeGreaterThanOrEqual(4.5)
  expect(await page.locator('body').innerText()).not.toMatch(/to come/i)
  // the lines' key is type, 12 px+, not SVG text that shrinks with the chart
  for (const size of await bea.locator('.bea-end').evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)))) expect(size).toBeGreaterThanOrEqual(12)
  // A round's strokes draw on in 400-900 ms.
  const ms = await bea.locator('.bea-line[data-line="trust"] .bea-seg').last().evaluate((e) => {
    const s = getComputedStyle(e)
    return { name: s.animationName, dur: parseFloat(s.animationDuration) * (s.animationDuration.endsWith('ms') ? 1 : 1000) }
  })
  expect(ms.name).toBe('bea-draw')
  expect(ms.dur).toBeGreaterThanOrEqual(400)
  expect(ms.dur).toBeLessThanOrEqual(900)
  // Under reduced motion the strokes fade in instead.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await bea.locator('.bea-seg').first().evaluate((e) => getComputedStyle(e).animationName)).toBe('bea-fade')
})

test('round 1 opens on a blank page in Bea’s voice, not a placeholder (1440x900)', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'phone', 'desktop rail')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  const bea = page.locator('.actions-sheet .bea-page')
  await expect(bea).toBeVisible()
  await expect(bea).toHaveAttribute('data-rounds', '0')
  const cap = await readCaption(page, '.actions-sheet .bea-page .bea-caption')
  expect(cap.text).toMatch(/^Round 1\./)
  expect(cap.font).toBeGreaterThanOrEqual(14)
  expect(cap.ratio).toBeGreaterThanOrEqual(4.5)
  // the page sits under the opening line, clear of it
  const r = await page.evaluate(() => ({
    line: document.querySelector('.actions-sheet .receipt[data-kind="opening"]')!.getBoundingClientRect().bottom,
    page: document.querySelector('.actions-sheet .bea-page')!.getBoundingClientRect().top,
  }))
  expect(r.page).toBeGreaterThanOrEqual(r.line)
})

import { expect, test, type Page } from '@playwright/test'
import { fillSeed } from './setupSeed'

// Plan item 889 (item 964: its board a race): Bea's crayon page fills in as the game runs (plan item 903: its chart a chalk tally board) (it replaced the ledger's wireframe stall and its
// 'Takings to come' note). After round 3 each line has a point per round's end (4+ with the opening), the caption is
// 14 px+ and AA on the page, no placeholder text is left, and a round's bars chalk in within 400 ms (a fade under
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
  expect(await bea.locator('.bea-sketch').count(), 'round 1 sketch gone once a round is chalked').toBe(0)
  // (plan item 964: a lane column per round of the game, a chalk segment per round played on each line, and a marker
  // per line at its newest count, which the key under the board reads too)
  expect(await bea.locator('.bea-col[data-state="played"]').count(), 'played columns').toBe(played)
  for (const line of ['trust', 'land']) {
    expect(await bea.locator(`.bea-seg[data-line="${line}"]`).count(), `${line} segments`).toBe(played)
    const value = await bea.locator(`.bea-marker[data-line="${line}"]`).getAttribute('data-value')
    await expect(bea.locator(`.bea-end[data-line="${line}"]`)).toHaveText(new RegExp(`^${value} `))
  }
  expect(await bea.locator('.bea-col').count()).toBeGreaterThanOrEqual(10)
  const cap = await readCaption(page, `${root} .bea-caption`)
  expect(cap.text).toMatch(new RegExp(`^(Round ${played}: |We won!)`))
  expect(cap.font).toBeGreaterThanOrEqual(14)
  expect(cap.ratio).toBeGreaterThanOrEqual(4.5)
  expect(await page.locator('body').innerText()).not.toMatch(/to come/i)
  // the lines' key is type, 12 px+, not SVG text that shrinks with the chart
  for (const size of await bea.locator('.bea-end').evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)))) expect(size).toBeGreaterThanOrEqual(12)
  // A round's segments chalk on within 400 ms, and the markers (and Hollowell's van) move in 250-400 ms (plan item 964).
  const ms = await bea.locator('.bea-seg').last().evaluate((e) => {
    const s = getComputedStyle(e)
    return { name: s.animationName, dur: parseFloat(s.animationDuration) * (s.animationDuration.endsWith('ms') ? 1 : 1000) }
  })
  expect(ms.name).toBe('bea-draw')
  expect(ms.dur).toBeGreaterThanOrEqual(200)
  expect(ms.dur).toBeLessThanOrEqual(400)
  for (const sel of ['.bea-marker', '.bea-van']) {
    const t = await bea.locator(sel).first().evaluate((e) => {
      const s = getComputedStyle(e)
      return { prop: s.transitionProperty, dur: parseFloat(s.transitionDuration) * (s.transitionDuration.endsWith('ms') ? 1 : 1000) }
    })
    expect(t.prop, sel).toContain('transform')
    expect(t.dur, sel).toBeGreaterThanOrEqual(250)
    expect(t.dur, sel).toBeLessThanOrEqual(400)
  }
  // Under reduced motion the segments fade in instead.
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
  expect(cap.text).toMatch(/^Round 1, chalk ready\./)
  expect(cap.font).toBeGreaterThanOrEqual(14)
  expect(cap.ratio).toBeGreaterThanOrEqual(4.5)
  // the page sits under the opening line, clear of it
  const r = await page.evaluate(() => ({
    line: document.querySelector('.actions-sheet .receipt[data-kind="opening"]')!.getBoundingClientRect().bottom,
    page: document.querySelector('.actions-sheet .bea-page')!.getBoundingClientRect().top,
  }))
  expect(r.page).toBeGreaterThanOrEqual(r.line)
  // Plan item 903: round 1 is a chalk board ready to fill: a lane column per round of the game (10 in 260 px or less),
  // round 1 boxed, the rest to come.
  await expect(bea.locator('.bea-col[data-state="now"][data-round="1"] .bea-now')).toHaveCount(1)
  expect(await bea.locator('.bea-col[data-state="todo"]').count()).toBe(9)
  expect(await bea.locator('.bea-slate').count()).toBe(1)
  const board = await bea.locator('.bea-chart').boundingBox()
  expect(board!.width).toBeLessThanOrEqual(268)
  expect(board!.width).toBeGreaterThanOrEqual(200)
  // Plan item 964: from round 1 the race shows its goal lane (a star slot per region needed), the loss line, both
  // markers and their projections, Hollowell's van, and Bea's chalk note.
  await expect(bea.locator('.bea-goal .bea-slot')).toHaveCount(5)
  await expect(bea.locator('.bea-loss')).toHaveCount(1)
  await expect(bea.locator('.bea-marker')).toHaveCount(2)
  await expect(bea.locator('.bea-proj path')).toHaveCount(2)
  await expect(bea.locator('.bea-van')).toHaveCount(1)
  await expect(bea.locator('.bea-note')).toContainText('10 rounds')
  // ...so 60% or more of the slate carries drawn content: on a 10x6 grid of cells, a cell counts when a drawn
  // element (the slate itself, its chalk rules and the danger band left out) crosses it.
  const share = await bea.locator('.bea-chart').evaluate((svg) => {
    const box = svg.getBoundingClientRect()
    const rects = [...svg.querySelectorAll('*')]
      .filter((e) => e instanceof SVGGraphicsElement && !(e instanceof SVGGElement) && !e.matches('.bea-slate, .bea-grid, .bea-danger, title'))
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width + r.height > 0)
    let cells = 0
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 6; j++) {
        const l = box.left + (i / 10) * box.width
        const t = box.top + (j / 6) * box.height
        if (rects.some((q) => q.right >= l && q.left <= l + box.width / 10 && q.bottom >= t && q.top <= t + box.height / 6)) cells++
      }
    return cells / 60
  })
  expect(share, 'round 1 slate drawn share').toBeGreaterThanOrEqual(0.6)
  // Its words read at 4.5:1 or better on the slate.
  const ratios = await bea.locator('.bea-chart').evaluate((svg) => {
    const rgb = (c: string) => {
      const n = (c.replace(/^color\(srgb/, '').match(/[\d.]+/g) ?? []).slice(0, 4).map(Number)
      return c.startsWith('color(') ? [...n.slice(0, 3).map((v) => v * 255), n[3] ?? 1] : [n[0]!, n[1]!, n[2]!, n[3] ?? 1]
    }
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!)
    }
    const slate = rgb(getComputedStyle(svg.querySelector('.bea-slate')!).fill)
    return [...svg.querySelectorAll('text')].map((t) => {
      const c = rgb(getComputedStyle(t).fill)
      // a translucent chalk is blended onto the slate (or the marker's own disc for its letter)
      const under = t.closest('.bea-marker, .bea-hw') ? rgb(getComputedStyle(t.parentElement!.querySelector('circle, rect')!).fill) : slate
      const mix = c.slice(0, 3).map((v, i) => v * c[3]! + under[i]! * (1 - c[3]!))
      const [a, b] = [lum(mix), lum(under)]
      return { text: t.textContent, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) }
    })
  })
  for (const r of ratios) expect(r.ratio, r.text ?? '').toBeGreaterThanOrEqual(4.5)
  const gaps = await page.evaluate(() => {
    const top = (s: string) => document.querySelector(s)!.getBoundingClientRect()
    const line = top('.actions-sheet .receipt[data-kind="opening"]').bottom
    const art = top('.actions-sheet .bea-page .bea-chart')
    const words = top('.actions-sheet .bea-page .bea-foot')
    return [art.top - line, words.top - art.bottom]
  })
  for (const g of gaps) expect(g).toBeGreaterThanOrEqual(-1)
  for (const g of gaps) expect(g).toBeLessThanOrEqual(48)
})

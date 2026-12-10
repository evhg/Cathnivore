import { test, expect, type Page } from '@playwright/test'
import { fillSeed } from './setupSeed'
import { IMPROVEMENTS } from '../src/content/improvements'
import { improvementGist } from '../src/ui/actionLabel'

// Plan item 936: Sell's and Graft's cards say in words what they pay ('Sell for 1 Mark' at D, 'Graft / Earn 1 Produce,
// 1 Mark'), 13 px or larger at 4.5:1 on the card, matching the play's own rules text (its accessible name). At D an
// Invest card says its Improvement's ability under its name ('Buy Tide Tables / Rebuts cost 1 less'), from its rules.
async function start(page: Page) {
  await page.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], playedAny: true })))
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await fillSeed(page, '7')
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('.game').waitFor()
  await page.mouse.move(5, 5)
}

function lum(c: string) {
  const [r, g, b] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

for (const vp of [{ name: 'P', width: 390, height: 844 }, { name: 'D', width: 1440, height: 900 }]) {
  test(`Sell and Graft say what they pay at ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height })
    await start(page)
    const hand = vp.name === 'P' ? '.action-tray' : '.table-hand'
    // (on a phone Sell's line doesn't fit beside its name or over its coins: its gain chip says it there)
    for (const kind of vp.name === 'P' ? (['graft'] as const) : (['sell', 'graft', 'invest'] as const)) {
      const card = page
        .locator(
          kind === 'sell'
            ? `${hand} .action-sell[data-hand-card]`
            : kind === 'invest'
              ? `${hand} [data-hand-card]:not([data-terse]):not([data-dense]):has(> button[aria-label^="Invest: buy"]:not(:disabled))`
              : `${hand} [data-hand-card]:has(> button[aria-label^="Graft:"])`,
        )
        .first()
      await card.scrollIntoViewIfNeeded()
      const face = card.locator('> button').first()
      const effect = face.locator('.action-effect')
      await expect(effect).toBeVisible()
      const label = (await face.getAttribute('aria-label'))!
      const words = (await effect.textContent())!.trim()
      // the line names the payout the rules text gives
      if (kind === 'sell') expect(label.endsWith(words)).toBe(true)
      else if (kind === 'invest') {
        const card = IMPROVEMENTS.find((c) => label.startsWith(`Invest: buy ${c.name} (`))!
        expect(words).toBe(improvementGist(card.text))
      }
      else for (const [, n, what] of words.matchAll(/(\d+) (Produce|Marks?)/g)) expect(label).toContain(`+${n} ${what}`)
      const m = await effect.evaluate((el) => {
        const cs = getComputedStyle(el)
        let bg = 'rgba(0, 0, 0, 0)'
        for (let p: Element | null = el; p && /rgba\(.*, 0\)$|transparent/.test(bg); p = p.parentElement) bg = getComputedStyle(p).backgroundColor
        const r = el.getBoundingClientRect()
        const f = el.closest('button')!.getBoundingClientRect()
        return { size: parseFloat(cs.fontSize), color: cs.color, opacity: cs.opacity, bg, inside: r.left >= f.left - 0.5 && r.right <= f.right + 0.5 && r.bottom <= f.bottom + 0.5 }
      })
      expect(m.size, `${kind} ${words}`).toBeGreaterThanOrEqual(13)
      expect(m.inside).toBe(true)
      // the colour mixes toward the paper (color-mix), so read its alpha over the card's ground
      const a = Number((m.color.match(/[\d.]+/g) ?? [])[3] ?? 1)
      const fg = lum(m.color) * a + lum(m.bg) * (1 - a)
      const [hi, lo] = [Math.max(fg, lum(m.bg)), Math.min(fg, lum(m.bg))]
      expect((hi + 0.05) / (lo + 0.05)).toBeGreaterThanOrEqual(4.5)
    }
  })
}

// Plan item 936: on a phone the tray's cost and gain chips carry 20 px resource glyphs and 15 px figures (were 13 and
// 13), gains on their dashed ground and prices on a solid tag, and no chip lies over its card's name or 'i'.
// SHOT_936=<path prefix> shoots each card.
for (const width of [360, 390]) {
  test(`the phone tray's chips read at a glance at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await start(page)
    const items = page.locator('.action-tray .actions > .action-item:has(> button:first-child:not(:disabled) .action-cost)')
    const n = await items.count()
    expect(n).toBeGreaterThanOrEqual(3)
    let gains = 0
    for (let k = 0; k < n; k++) {
      const c = items.nth(k)
      await c.evaluate((e) => e.scrollIntoView({ inline: 'center', block: 'nearest' }))
      await page.waitForTimeout(300)
      const m = await c.evaluate((it) => {
        const ch = it.querySelector('.action-cost')!
        const box = (e: Element | null | undefined) => e?.getBoundingClientRect()
        // boxes overlapping by more than 3 px each way (a round 'i' over a pill's end grazes its box corner, not the pill)
        const hit = (a?: DOMRect, b?: DOMRect) => !!a && !!b && b.width > 0 && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3
        const svgs = [...ch.querySelectorAll('svg')].map((s) => s.getBoundingClientRect().width)
        const cs = getComputedStyle(ch)
        const f = it.querySelector(':scope > button:first-child')!
        return { label: it.textContent?.slice(0, 30), over: f.scrollHeight - f.clientHeight, svgs, fs: parseFloat(cs.fontSize), gain: ch.classList.contains('action-gain'), free: ch.classList.contains('action-free'), dashed: cs.borderTopStyle === 'dashed',
          overName: hit(box(ch), box(it.querySelector('.action-name'))), overI: hit(box(ch), box(it.querySelector('.tooltip-info'))) }
      })
      for (const w of m.svgs) expect(w).toBeGreaterThanOrEqual(19.5)
      expect(m.fs).toBeGreaterThanOrEqual(15)
      if (!m.free) expect(m.dashed, JSON.stringify(m)).toBe(m.gain)
      if (m.gain) gains++
      expect(m.overName).toBe(false)
      // nothing on the face runs past its foot (a too-full card sheds its ability line: data-shed)
      expect(m.over, m.label).toBeLessThanOrEqual(1)
      if (process.env.SHOT_936) await c.screenshot({ path: `${process.env.SHOT_936}-${width}-${k}.png` })
      expect(m.overI, JSON.stringify(m)).toBe(false)
    }
    expect(gains).toBeGreaterThanOrEqual(1)
  })
}

// Plan item 936: a one-region Role card on a phone says what it does there ('No Expand in Brindle Hills'), the head
// matching its producer's rules text, and the line ends inside the card (two lines, 'Brindle' alone at 360).
for (const width of [360, 390]) {
  test(`a one-region Role says what it does there at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await start(page)
    const card = page.locator('.action-tray .actions > .action-item:has(.action-pick-what)').first()
    await expect(card).toHaveCount(1)
    await card.evaluate((e) => e.scrollIntoView({ inline: 'center', block: 'nearest' }))
    await page.waitForTimeout(400)
    const m = await card.evaluate((it) => {
      const f = it.querySelector(':scope > button:first-child')!, pk = it.querySelector<HTMLElement>('.action-pick')!
      return { line: pk.innerText.replace(/\s+/g, ' ').trim(), aria: f.getAttribute('aria-label') ?? '', fs: parseFloat(getComputedStyle(pk).fontSize),
        past: pk.getBoundingClientRect().bottom - f.getBoundingClientRect().bottom, over: f.scrollHeight - f.clientHeight }
    })
    expect(m.line).toMatch(/^(No Expand|Free Stall|−1 Doubt) in \w+/)
    if (width < 375) expect(m.line).toMatch(/ in \S+$/)
    const region = m.line.split(' in ')[1]!
    expect(m.aria).toContain(region)
    expect(m.fs).toBeGreaterThanOrEqual(12)
    expect(m.past).toBeLessThanOrEqual(-4)
    expect(m.over).toBeLessThanOrEqual(0)
  })
}

// Plan item 936: at D the one-region Role keeps 'in Brindle Hills' at rest (the head would make the face a line
// taller) and says what it does there once picked up: hovered or focused, 'No Expand in Brindle Hills', 13 px or
// larger, inside the held card.
test('a one-region Role held in the desktop hand says what it does there', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await start(page)
  const card = page.locator('.table-hand .action-item:has(.action-pick-what)').first()
  await expect(card).toHaveCount(1)
  const read = () =>
    card.evaluate((it) => {
      const f = it.querySelector(':scope > button:first-child')!, pk = it.querySelector<HTMLElement>('.action-pick')!
      return { line: pk.innerText.replace(/\s+/g, ' ').trim(), fs: parseFloat(getComputedStyle(pk).fontSize),
        past: pk.getBoundingClientRect().bottom - f.getBoundingClientRect().bottom }
    })
  expect((await read()).line).toMatch(/^in \w+/)
  await card.locator('button').first().focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect.poll(async () => (await read()).line).toMatch(/^(No Expand|Free Stall|−1 Doubt) in \w+/)
  await page.waitForTimeout(400)
  const m = await read()
  expect(m.fs).toBeGreaterThanOrEqual(13)
  expect(m.past).toBeLessThanOrEqual(0)
})

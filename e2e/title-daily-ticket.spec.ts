import { expect, test, type Page } from '@playwright/test'

// Plan item 959: on a phone the Daily's tag is a market ticket. Today's number in figures (22 px or more) on a
// perforated stub, today's status and 'Next in 20h 38m' ticking each minute, the same countdown D's board shows;
// before the tutorial it reads 'after Chapter 1' and sits inside 182-370 x 690-760 at 390x844, clear of Quick Game;
// its words 12 px or more at 4.5:1 in both themes; a won Daily pins a pennant to the stub.
const PLAYED = JSON.stringify({ version: 1, completed: [], playedAny: true })
const AT = new Date('2026-12-10T03:22:00Z')

async function open(page: Page, save: 'fresh' | 'open' | 'won') {
  await page.clock.install({ time: AT })
  await page.addInitScript(
    ([c, d]) => {
      if (c) localStorage.setItem('cathnivore:campaign:v1', c)
      if (d) localStorage.setItem('cathnivore:daily', d)
    },
    [save === 'fresh' ? null : PLAYED, save === 'won' ? JSON.stringify({ results: { '2026-12-10': { won: true, rounds: 9, regions: 4, trust: 8 } } }) : null],
  )
  await page.goto('/')
  await page.locator('.title-menu').waitFor()
  await page.clock.runFor(3000) // the title's rise
}

/** Each visible word in the ticket: its size and its contrast on the paper or stub behind it. */
const words = (page: Page) =>
  page.locator('.title-daily').evaluate((b) => {
    const parse = (c: string) => {
      const m = c.match(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)/)
      if (m) return [+m[1]!, +m[2]!, +m[3]!]
      const n = c.match(/rgba?\((\d+), (\d+), (\d+)/)!
      return [+n[1]! / 255, +n[2]! / 255, +n[3]! / 255]
    }
    const lum = (c: string) => {
      const [r, g, bl] = parse(c).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!
    }
    const bgOf = (e: Element) => {
      for (let x: Element | null = e; x; x = x.parentElement) {
        const c = getComputedStyle(x).backgroundColor
        if (!/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c
      }
      return 'rgb(255, 255, 255)'
    }
    return [...b.querySelectorAll('*')]
      .filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().width > 2)
      .map((e) => {
        const a = lum(getComputedStyle(e).color)
        const z = lum(bgOf(e))
        return { text: e.textContent!.trim(), px: parseFloat(getComputedStyle(e).fontSize), contrast: (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05), cut: (e as HTMLElement).scrollWidth > (e as HTMLElement).clientWidth + 1 }
      })
  })

const box = (page: Page, sel: string) => page.locator(sel).first().evaluate((e) => e.getBoundingClientRect().toJSON() as DOMRect)

test.describe('the phone title’s Daily ticket (plan item 959)', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) > 600, 'a phone’s tag')

  for (const scheme of ['light', 'dark'] as const) {
    test(`a first visit: the ticket beside Quick Game says 'after Chapter 1' (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme })
      await open(page, 'fresh')
      const t = await box(page, '.title-daily')
      const q = await box(page, '.title-quick')
      expect(t.left).toBeGreaterThanOrEqual(182)
      expect(t.right).toBeLessThanOrEqual(370.5)
      expect(t.top).toBeGreaterThanOrEqual(690)
      expect(t.bottom).toBeLessThanOrEqual(760)
      expect(q.right).toBeLessThanOrEqual(t.left)
      await expect(page.locator('.title-daily .title-cta-after')).toHaveText('after Chapter 1')
      await expect(page.locator('.title-daily-stub-no')).toHaveText('#39')
      const w = await words(page)
      for (const x of w) {
        expect(x.px, x.text).toBeGreaterThanOrEqual(12)
        expect(x.contrast, x.text).toBeGreaterThanOrEqual(4.5)
        expect(x.cut, x.text).toBe(false)
      }
      expect(w.find((x) => x.text === '#39')!.px).toBeGreaterThanOrEqual(22)
    })
  }

  test("a returning player: no sale yet, 'Next in' ticking each minute, the same minute as D's card", async ({ page }) => {
    await open(page, 'open')
    await expect(page.locator('.title-daily-status')).toHaveText('No sale yet')
    await expect(page.locator('.title-daily-next')).toHaveText('Next in 20h 38m')
    await expect(page.locator('.title-daily-pennant')).toHaveCount(0)
    for (const x of await words(page)) {
      expect(x.px, x.text).toBeGreaterThanOrEqual(12)
      expect(x.contrast, x.text).toBeGreaterThanOrEqual(4.5)
    }
    await page.clock.runFor(60_000)
    await expect(page.locator('.title-daily-next')).toHaveText('Next in 20h 37m')
    const phone = (await page.locator('.title-daily-next').textContent())!.replace('Next in ', '').replace(' ', ' ')
    // D's face-down card, at the same moment
    await page.setViewportSize({ width: 1440, height: 900 })
    await expect(page.locator('.ritual-card-in:visible')).toHaveText(`in ${phone}`)
  })

  test('a won Daily: Sold on the ticket line and a pennant pinned to the stub, in both themes', async ({ page }) => {
    await open(page, 'won')
    await expect(page.locator('.title-daily-status')).toHaveText('Sold · 4/5 regions')
    await expect(page.locator('.title-daily-pennant')).toBeVisible()
    const s = await box(page, '.title-daily-stub')
    const p = await box(page, '.title-daily-pennant')
    expect(p.left).toBeGreaterThanOrEqual(s.left)
    expect(p.right).toBeLessThanOrEqual(s.right)
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme })
      for (const x of await words(page)) expect(x.contrast, `${scheme} ${x.text}`).toBeGreaterThanOrEqual(4.5)
    }
  })
})

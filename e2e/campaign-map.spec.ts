import { test, expect } from '@playwright/test'

// Plan item 35: the campaign screen is a map of Marrow. Won chapters free their regions; Cath stands at
// the next chapter; the map never scrolls the page sideways on a phone.
const KEY = 'cathnivore:campaign:v1'

test('a fresh campaign: nothing freed, Cath at chapter 1, no sideways scroll', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Campaign' }).click()
  await expect(page.locator('.cmp-map [data-region]')).toHaveCount(7)
  await expect(page.locator('.cmp-map [data-liberated="true"]')).toHaveCount(0)
  await expect(page.locator('.cmp-map-cath')).toHaveAttribute('data-at', 'fresh-meat')
  // Plan item 748: each held region's tape carries one hung sign (three in a row read as the letters 'HHH').
  const tapes = page.locator('.cmp-map .cmp-tape')
  expect(await tapes.count()).toBeGreaterThan(0)
  for (const t of await tapes.all()) await expect(t.locator('.cmp-tape-card')).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('chapter 1 won: its regions are freed and Cath moves to chapter 2, across a reload', async ({ page }) => {
  await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ version: 1, completed: ['fresh-meat'], tutorialDone: true })), KEY)
  await page.goto('/')
  await page.getByRole('button', { name: 'Campaign' }).click()
  await expect(page.locator('.cmp-map [data-region="brindleHills"]')).toHaveAttribute('data-liberated', 'true')
  await expect(page.locator('.cmp-map [data-region="highmoor"]')).toHaveAttribute('data-liberated', 'true')
  await expect(page.locator('.cmp-map [data-region="saltmarsh"]')).toHaveAttribute('data-liberated', 'false')
  await expect(page.locator('.cmp-map-cath')).toHaveAttribute('data-at', 'word-of-mouth')
  await expect(page.getByRole('img', { name: /2 of 7 regions liberated/ })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Campaign' }).click()
  await expect(page.locator('.cmp-map-cath')).toHaveAttribute('data-at', 'word-of-mouth')
})

test('a map pin starts its chapter (on a phone it opens the chapter first)', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Campaign' }).click()
  await page.locator('.cmp-pin').nth(1).click()
  if (page.viewportSize()!.width <= 600) {
    // Plan item 386: the stop opens its chapter in the sheet under the map; its card starts it.
    await expect(page.locator('.cmp-stop.is-open')).toHaveAttribute('data-chapter', 'word-of-mouth')
    await page.locator('.cmp-stop.is-open .cmp-card').click()
  }
  await expect(page.locator('.scene')).toBeVisible()
})

// Plan item 386: the phone's Campaign is one screen: the open chapter's Play key whole with no scroll, all six chapters
// reachable by the map's stops or a row of tabs (44 px+), one Cath (the presenter; the map marks her stop with a leaf).
for (const [w, h] of [[390, 844], [375, 667]] as const) {
  test(`phone ${w}x${h}: the chapters picked on the map or the tabs, the open one's Play above the fold, one Cath`, async ({ page }) => {
    test.skip(page.viewportSize()!.width > 600, 'phone layout')
    await page.setViewportSize({ width: w, height: h })
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ version: 1, completed: ['fresh-meat'], tutorialDone: true })), KEY)
    await page.goto('/')
    await page.getByRole('button', { name: 'Campaign' }).click()
    const open = page.locator('.cmp-stop.is-open')
    await expect(open).toHaveAttribute('data-chapter', 'word-of-mouth')
    await expect(page.locator('.cmp-pin.is-picked')).toHaveAttribute('data-chapter', 'word-of-mouth')
    const cta = (await open.locator('.cmp-cta').boundingBox())!
    expect(cta.y).toBeGreaterThanOrEqual(0)
    expect(cta.y + cta.height).toBeLessThanOrEqual(h)
    expect(cta.x + cta.width).toBeLessThanOrEqual(w)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    // One Cath: the presenter in the header, and a leaf pin (not a figure) on the map.
    await expect(page.locator('.cmp-header-cath')).toHaveCount(1)
    await expect(page.locator('.cmp-map-cath .cmp-leaf-pin')).toHaveCount(1)
    // Hit targets: six postcards 280 px or more across (plan item 967: the deck took the tab row's place) and six
    // stops, 44 px or more.
    await expect(page.locator('.cmp-tab')).toHaveCount(0)
    const cards = page.locator('.cmp-path > .cmp-stop > .cmp-card')
    await expect(cards).toHaveCount(6)
    for (const b of await cards.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect))) {
      expect(b.width).toBeGreaterThanOrEqual(280)
    }
    for (const b of await page.locator('.cmp-pin-hit').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect))) {
      expect(b.width).toBeGreaterThanOrEqual(44)
    }
    // A stop opens its chapter (plan item 967: the tab row is gone); a stop on the map opens another; Cath speaks about the open one.
    await page.locator('.cmp-pin').nth(4).locator('.cmp-pin-hit').click({ force: true })
    await expect(open).toHaveAttribute('data-chapter', 'friends-in-low-places')
    await expect(page.locator('.cmp-cath')).toHaveAttribute('data-chapter', 'friends-in-low-places')
    await page.locator('.cmp-pin').nth(0).click()
    await expect(open).toHaveAttribute('data-chapter', 'fresh-meat')
    // The sheet slides to it (a smooth scroll).
    await expect
      .poll(async () => {
        const b = (await page.locator('.cmp-stop[data-chapter="fresh-meat"] .cmp-card').boundingBox())!
        return b.x >= 0 && b.x + b.width <= w
      }, { timeout: 5000 })
      .toBe(true)
    await expect(open).toHaveAttribute('data-chapter', 'fresh-meat')
    const card = (await open.locator('.cmp-card').boundingBox())!
    expect(card.x + card.width).toBeLessThanOrEqual(w)
    expect(card.y + card.height).toBeLessThanOrEqual(h)
  })
}

test('winning chapter 1 presses its seals, and they persist across a reload', async ({ page }) => {
  // Autoplay (HeuristicBot) wins chapter 1 by round 4: the win and the feat, not the swift round-3 seal.
  await page.goto('/?e2eAutoplay=1')
  await page.getByRole('button', { name: 'Campaign' }).click()
  await page.getByRole('button', { name: /^Fresh Meat/ }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.locator('.end-screen')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.locator('.scene')).toBeVisible()
  const seals = (p: typeof page) => p.locator('.cmp-stop').first().locator('.cmp-seal')
  const read = async () => seals(page).evaluateAll((els) => els.map((e) => `${e.getAttribute('data-seal')}:${e.getAttribute('data-earned')}`))
  await page.goto('/')
  await page.getByRole('button', { name: 'Campaign' }).click()
  // The Campaign renders after the click; read the seals once all three are there (a cold load read none).
  await expect(seals(page)).toHaveCount(3)
  expect(await read()).toEqual(['win:true', 'hard:false', 'feat:true'])
  await expect(page.locator('.cmp-map-cath')).toHaveAttribute('data-at', 'word-of-mouth')
  await page.reload()
  await page.getByRole('button', { name: 'Campaign' }).click()
  // The Campaign renders after the click; read the seals once all three are there (a cold load read none).
  await expect(seals(page)).toHaveCount(3)
  expect(await read()).toEqual(['win:true', 'hard:false', 'feat:true'])
  // Chapter 1 has no Hard replay (its second seal is the swift win); a later won chapter does.
  await expect(page.locator('.cmp-stop').first().locator('.cmp-hard')).toHaveCount(0)
})

test('a won chapter offers Play on Hard, which starts it on Hard', async ({ page }) => {
  await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ version: 1, completed: ['fresh-meat', 'word-of-mouth'], tutorialDone: true, coachedChapters: ['word-of-mouth'] })), KEY)
  await page.goto('/')
  await page.getByRole('button', { name: 'Campaign' }).click()
  await page.locator('.cmp-stop').nth(1).getByRole('button', { name: 'Play on Hard' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  // Hard starts Public Trust at 8 (normal: 10).
  await expect(page.locator('[data-tutorial="trust"] .board-num')).toHaveText('8')
})

async function winChapter1AndReturn(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/?e2eAutoplay=1')
  await page.getByRole('button', { name: 'Campaign' }).click()
  await page.getByRole('button', { name: /^Fresh Meat/ }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.locator('.end-screen')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.locator('.scene')).toBeVisible()
  // Through the closing scene, back to the campaign.
  for (let i = 0; i < 30 && (await page.locator('.scene').count()) > 0; i++) {
    await page.getByRole('button', { name: /Continue|Next/ }).first().click()
  }
}

test('a first win plays the chapter-complete moment: the region floods, Cath walks on, the next stop slides in', async ({ page }) => {
  await winChapter1AndReturn(page)
  const map = page.locator('.cmp-map')
  // It starts with chapter 1's regions still held and Cath at its pin...
  await expect(map).toHaveAttribute('data-phase', /before|flood/)
  await page.screenshot({ path: `e2e/screenshots/cmpmap/moment-${test.info().project.name}-1.png` })
  // Plan item 830: the colour floods out from the region's centre over ~1 s (the disc grows from shut to past the
  // hex's corners), with the co-op's wax seal pressed on it.
  const disc = page.locator('.cmp-map [data-region="brindleHills"] .cmp-flood-disc')
  await expect(page.locator('.cmp-map [data-region="brindleHills"] .cmp-map-flood')).toHaveAttribute('data-flood', 'open', { timeout: 6000 })
  const r1 = Number(await disc.getAttribute('r'))
  await expect.poll(async () => Number(await disc.getAttribute('r')), { timeout: 3000 }).toBeGreaterThan(Math.max(r1, 52))
  await expect(page.locator('[data-flood-seal]')).toHaveCount(2)
  expect(await page.locator('[data-flood-seal]').first().evaluate((el) => getComputedStyle(el).animationName)).toBe('cmp-seal-press')
  // Plan item 885: Hollowell's glass cracks and falls away in shards on each freed region.
  await expect(page.locator('[data-glass]')).toHaveCount(2)
  expect(await page.locator('[data-glass] .cmp-glass-shard').first().evaluate((el) => getComputedStyle(el).animationName)).toBe('cmp-shard-fall')
  expect(await page.locator('[data-glass] .cmp-glass-cracks').first().evaluate((el) => getComputedStyle(el).animationName)).toContain('cmp-crack-run')
  await expect(map).toHaveAttribute('data-phase', 'walk', { timeout: 6000 })
  // Plan item 248: the freed regions bloom their colour back once, in 600-1000 ms.
  const paint = page.locator('.cmp-map [data-region="brindleHills"] .cmp-map-flood > .cmp-map-paint')
  expect(await paint.evaluate((el) => getComputedStyle(el).animationName)).toBe('cmp-bloom')
  const ms = await paint.evaluate((el) => parseFloat(getComputedStyle(el).animationDuration) * 1000)
  expect(ms).toBeGreaterThanOrEqual(600)
  expect(ms).toBeLessThanOrEqual(1000)
  // Plan item 415: the chapter it opened is tied with the co-op's ribbon, cut in 600-900 ms as Cath walks on.
  const end = page.locator('.cmp-ribbon[data-ribbon="word-of-mouth"] .cmp-ribbon-end.is-l')
  expect(await end.evaluate((el) => getComputedStyle(el).animationName)).toBe('cmp-ribbon-l')
  const cut = await end.evaluate((el) => parseFloat(getComputedStyle(el).animationDuration) * 1000)
  expect(cut).toBeGreaterThanOrEqual(600)
  expect(cut).toBeLessThanOrEqual(900)
  // Plan item 556: the seal on its knot cracks in 600 ms.
  const half = page.locator('[data-seal-crack="word-of-mouth"] .cmp-seal-half.is-l')
  expect(await half.evaluate((el) => getComputedStyle(el).animationName)).toBe('cmp-seal-crack-l')
  expect(await half.evaluate((el) => parseFloat(getComputedStyle(el).animationDuration) * 1000)).toBe(600)
  await page.waitForTimeout(500)
  await page.screenshot({ path: `e2e/screenshots/cmpmap/moment-${test.info().project.name}-2.png` })
  // ...and ends with them freed and Cath at chapter 2.
  await expect(map).toHaveAttribute('data-phase', 'done', { timeout: 6000 })
  await expect(page.locator('.cmp-map [data-region="brindleHills"]')).toHaveAttribute('data-liberated', 'true')
  await expect(page.locator('.cmp-map-cath')).toHaveAttribute('data-at', 'word-of-mouth')
  await expect(page.locator('.cmp-map-next')).toContainText('Word of Mouth')
  // Not again on the next visit.
  await page.goto('/')
  await page.getByRole('button', { name: 'Campaign' }).click()
  await expect(map).toHaveAttribute('data-phase', 'done')
  await expect(page.locator('.cmp-map-next')).toHaveCount(0)
  await expect(page.locator('.cmp-ribbon')).toHaveCount(0)
})

test('under reduced motion the moment fades instead of walking', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await winChapter1AndReturn(page)
  await expect(page.locator('.cmp-map')).toHaveAttribute('data-phase', 'walk', { timeout: 6000 })
  const cath = page.locator('.cmp-map-cath')
  expect(await cath.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe('0s')
  expect(await cath.evaluate((el) => getComputedStyle(el).animationName)).toBe('cmp-fade')
  // Plan item 248: the bloom is a plain colour fade here (item 830: the flood's disc is open at once, the copy fades in).
  expect(await page.locator('.cmp-map [data-region="brindleHills"] .cmp-map-flood > .cmp-map-paint').evaluate((el) => getComputedStyle(el).animationName)).toBe('cmp-colour-in')
  expect(await page.locator('.cmp-map [data-region="brindleHills"] .cmp-map-flood').evaluate((el) => getComputedStyle(el).animationName)).toBe('cmp-fade')
  expect(Number(await page.locator('.cmp-map [data-region="brindleHills"] .cmp-flood-disc').getAttribute('r'))).toBeGreaterThan(52)
  expect(await page.locator('[data-flood-seal]').first().evaluate((el) => getComputedStyle(el).animationName)).toBe('cmp-seal-fade')
  // Plan item 885: the glass only fades.
  expect(await page.locator('[data-glass] .cmp-glass-shard').first().evaluate((el) => getComputedStyle(el).animationName)).toBe('cmp-fade')
  // Plan item 415: the ribbon only fades.
  expect(await page.locator('.cmp-ribbon-end.is-r').evaluate((el) => getComputedStyle(el).animationName)).toBe('cmp-ribbon-fade')
  // Plan item 556: no seal crack, only the fade.
  expect(await page.locator('.cmp-seal-half.is-r').evaluate((el) => getComputedStyle(el).animationName)).toBe('cmp-ribbon-fade')
  await expect(page.locator('.cmp-map')).toHaveAttribute('data-phase', 'done', { timeout: 6000 })
})

test('the title\'s Campaign key shows how much of Marrow is freed', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.marrow-badge')).toHaveAttribute('data-free', '0')
  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ version: 1, completed: ['fresh-meat', 'word-of-mouth'], tutorialDone: true })), KEY)
  await page.reload()
  await expect(page.locator('.marrow-badge')).toHaveAttribute('data-free', '3')
  await expect(page.getByRole('button', { name: /Campaign.*3 of 7 regions liberated/ })).toBeVisible()
})

// Plan item 47: no region name runs into another, and Cath never stands on one ("Brindle Hills" ran into
// Kingsmarket, with Cath over "Hills").
test('region names stay clear of each other and of Cath', async ({ page }) => {
  for (const completed of [[], ['fresh-meat'], ['fresh-meat', 'word-of-mouth', 'growing-season']]) {
    await page.addInitScript(
      ([k, c]) => localStorage.setItem(k as string, JSON.stringify({ version: 1, completed: c, tutorialDone: true })),
      [KEY, completed] as const,
    )
    await page.goto('/')
    await page.getByRole('button', { name: 'Campaign' }).click()
    await expect(page.locator('.cmp-map-cath')).toBeVisible()
    const hits = await page.evaluate(() => {
      const ov = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1
      const names = [...document.querySelectorAll('.cmp-map-name')].map((e) => [e.textContent ?? '', e.getBoundingClientRect()] as const)
      const cath = document.querySelector('.cmp-map-cath')!.getBoundingClientRect()
      const out: string[] = []
      names.forEach(([n, r], i) => {
        if (ov(r, cath)) out.push(`${n} under Cath`)
        names.slice(i + 1).forEach(([m, q]) => ov(r, q) && out.push(`${n} x ${m}`))
      })
      return out
    })
    expect(hits, completed.join(',')).toEqual([])
  }
})

// Plan item 49: Marrow is painted country (each region its landmark, Hollowell's posts on what they hold), and
// at desktop widths the map spans the content width with the chapter cards beside it.
test('the map is painted country, and at desktop it spans the content width beside the cards', async ({ page }) => {
  await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ version: 1, completed: ['fresh-meat'], tutorialDone: true })), KEY)
  await page.goto('/')
  await page.getByRole('button', { name: 'Campaign' }).click()
  await expect(page.locator('.cmp-map [data-landmark]')).toHaveCount(7)
  // Five regions still held; Cath stands at Saltmarsh's pin, in front of its outlet (item 248: outlets, not posts).
  await expect(page.locator('.cmp-map .cmp-outlet')).toHaveCount(4)
  await expect(page.locator('.cmp-map-river')).toHaveCount(1)
  const m = await page.evaluate(() => {
    const main = document.querySelector('.campaign-screen')!
    const cs = getComputedStyle(main)
    const content = main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
    const map = document.querySelector('.cmp-map')!.getBoundingClientRect()
    const list = document.querySelector('.cmp-path')!.getBoundingClientRect()
    return { content, map: map.width, span: Math.max(map.right, list.right) - Math.min(map.left, list.left), side: list.left >= map.right - 1 }
  })
  expect(m.span / m.content).toBeGreaterThanOrEqual(0.8)
  if ((page.viewportSize()?.width ?? 0) >= 1100) {
    expect(m.side, 'cards beside the map').toBe(true)
    expect(m.map / m.content).toBeGreaterThanOrEqual(0.5)
  } else {
    expect(m.map / m.content).toBeGreaterThanOrEqual(0.95)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

// Plan item 248: the map is a diorama of the liberation: each region freed (full colour, a market stall), current
// (the next chapter's home) or locked (Hollowell's grey country with an outlet), and freed regions measurably more
// saturated than locked ones.
test('regions read freed, current or locked: markets in colour, Hollowell outlets in grey', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() =>
    localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: ['fresh-meat', 'word-of-mouth', 'growing-season'], tutorialDone: true })),
  )
  await page.goto('/')
  await page.getByRole('button', { name: 'Campaign' }).click()
  const regions = page.locator('.cmp-map [data-region]')
  await expect(regions).toHaveCount(7)
  const states = await regions.evaluateAll((els) => Object.fromEntries(els.map((e) => [e.getAttribute('data-region'), e.getAttribute('data-state')])))
  expect(Object.values(states).filter((v) => v === 'freed').length).toBe(4)
  expect(Object.values(states)).toContain('current')
  expect(Object.values(states)).toContain('locked')
  expect(Object.values(states).every((v) => ['freed', 'current', 'locked'].includes(String(v)))).toBe(true)
  await expect(page.locator('.cmp-map [data-building="stall"]')).toHaveCount(4)
  expect(await page.locator('.cmp-map [data-building="outlet"]').count()).toBeGreaterThanOrEqual(1)
  await page.waitForTimeout(300)
  await page.mouse.move(1, 1)
  // the land's colour, not the markers on it (the chapter's pennant is dyed the chapter's colour)
  await page.locator('.cmp-map-pennant').evaluate((el) => el.setAttribute('visibility', 'hidden'))
  // Mean HSV saturation over each region's face (a grid inside 0.85 of its inner radius), from a screenshot of the page.
  const boxes = await regions.evaluateAll((els) =>
    els.map((e) => {
      const r = e.querySelector('.cmp-map-ground')!.getBoundingClientRect()
      return { state: e.getAttribute('data-state'), x: r.x + r.width / 2, y: r.y + r.height / 2, rad: Math.min(r.width, r.height) / 2 }
    }),
  )
  const shot = (await page.screenshot()).toString('base64')
  const sats = await page.evaluate(
    async ({ shot, boxes }) => {
      const img = new Image()
      img.src = `data:image/png;base64,${shot}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const g = c.getContext('2d')!
      g.drawImage(img, 0, 0)
      const k = img.width / innerWidth
      return boxes.map((b) => {
        let sum = 0
        let n = 0
        for (let gy = -10; gy <= 10; gy++)
          for (let gx = -10; gx <= 10; gx++) {
            if (Math.hypot(gx, gy) > 8.5) continue
            const d = g.getImageData(Math.round((b.x + (gx / 10) * b.rad) * k), Math.round((b.y + (gy / 10) * b.rad) * k), 1, 1).data
            const mx = Math.max(d[0]!, d[1]!, d[2]!)
            const mn = Math.min(d[0]!, d[1]!, d[2]!)
            sum += mx === 0 ? 0 : (mx - mn) / mx
            n++
          }
        return { state: b.state, s: sum / n }
      })
    },
    { shot, boxes },
  )
  const mean = (...st: string[]) => {
    const xs = sats.filter((x) => st.includes(String(x.state))).map((x) => x.s)
    return xs.reduce((a, b) => a + b, 0) / xs.length
  }
  expect(mean('freed')).toBeGreaterThan(mean('locked') * 1.25)
  // Plan item 830 set held land grey and freed land 25 points more saturated; item 846 re-lights held land in Hollowell's
  // cool acrylic, kept apart from freed land by hue (its own case), with freed land still the richer: 10 points.
  expect(mean('freed') - mean('locked', 'current')).toBeGreaterThanOrEqual(0.1)
  // The road Cath has walked is inked solid, leg by leg.
  await expect(page.locator('.cmp-map-trail [data-leg]')).toHaveCount(3)
  expect(await page.locator('.cmp-map-trail [data-leg]').first().evaluate((el) => getComputedStyle(el).strokeDasharray)).not.toMatch(/^\d+(\.\d+)?px, [3-9]/)
})

test('plan item 830: a fresh campaign is all Hollowell, a finished one all colour, and the walked road draws on', async ({ page }) => {
  for (const won of [0, 6]) {
    await page.addInitScript(
      ([c]) => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: c, tutorialDone: true })),
      [['fresh-meat', 'word-of-mouth', 'growing-season', 'the-plan', 'friends-in-low-places', 'kingsmarket'].slice(0, won)],
    )
    await page.goto('/')
    await page.getByRole('button', { name: 'Campaign' }).click()
    await expect(page.locator('.cmp-map [data-liberated="true"]')).toHaveCount(won ? 7 : 0)
    const f = await page.locator('.cmp-map [data-region="oakvale"] > .cmp-map-paint').evaluate((el) => getComputedStyle(el).filter)
    // plan item 846: held land is under Hollowell's glass; plan item 885: its own country's paint, drained (not re-lit
    // one cyan), under its --land wash
    expect(f).toContain(won ? 'saturate(1.8)' : 'saturate(0.5)')
  }
  expect(await page.locator('.cmp-map-trail [data-leg]').first().evaluate((el) => getComputedStyle(el).animationName)).toBe('cmp-trail-in')
})

// Plan item 846: Hollowell's held land is glossy and cool, not a greyed-out widget: every held region's face measures
// HSV saturation >= 0.20, and held land stays apart from freed land by hue (>= 30 degrees) or luminance (>= 15%).
for (const scheme of ['light', 'dark'] as const) {
  test(`plan item 846: held land in Hollowell's own colour, apart from freed land (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: scheme })
    await page.addInitScript(() =>
      localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: ['fresh-meat', 'word-of-mouth', 'growing-season'], tutorialDone: true })),
    )
    await page.goto('/')
    await page.getByRole('button', { name: 'Campaign' }).click()
    await expect(page.locator('.cmp-map [data-liberated="true"]')).toHaveCount(4)
    await page.waitForTimeout(900)
    await page.mouse.move(1, 1)
    // the pointer off the chapters, so the map is at rest (item 1007's veil gone: 450 ms to let go, 400 ms to fade)
    await page.waitForTimeout(1000)
    await page.addStyleTag({ content: '.cmp-ticket, .cmp-ticket-lead, .cmp-pin, .cmp-map-pennant { visibility: hidden !important; }' })
    // saturation as seen (markers and all); hue and luminance of the land itself, with what stands on it hidden
    const shot = (await page.screenshot()).toString('base64')
    const land = await page.addStyleTag({
      content: '.cmp-map-dress, .cmp-landmark, .cmp-tape, .cmp-bunting, .cmp-map-name, .cmp-map-route, .cmp-map-trail, .cmp-map-river, .cmp-map-road, .cmp-map-lane, .cmp-map-cath, [class^="cmp-pin"] { visibility: hidden !important; }',
    })
    const landShot = (await page.screenshot()).toString('base64')
    await land.evaluate((el) => (el as Element).remove())
    const read = (shot: string) => page.evaluate(async (shot) => {
      const img = new Image()
      img.src = `data:image/png;base64,${shot}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const g = c.getContext('2d')!
      g.drawImage(img, 0, 0)
      const k = img.width / innerWidth
      const out: { held: boolean; s: number; hx: number; hy: number; l: number }[] = []
      for (const e of document.querySelectorAll('.cmp-map [data-region]')) {
        const r = e.querySelector('.cmp-map-ground')!.getBoundingClientRect()
        const cx = r.x + r.width / 2, cy = r.y + r.height / 2, rad = Math.min(r.width, r.height) / 2
        let s = 0, n = 0, hx = 0, hy = 0, l = 0
        for (let gy = -10; gy <= 10; gy++)
          for (let gx = -10; gx <= 10; gx++) {
            if (Math.hypot(gx, gy) > 8.5) continue
            const d = g.getImageData(Math.round((cx + (gx / 10) * rad) * k), Math.round((cy + (gy / 10) * rad) * k), 1, 1).data
            const R = d[0]!, G = d[1]!, B = d[2]!
            const mx = Math.max(R, G, B), mn = Math.min(R, G, B)
            s += mx ? (mx - mn) / mx : 0
            l += (0.2126 * R + 0.7152 * G + 0.0722 * B) / 255
            n++
            if (mx > mn) {
              const h = (mx === R ? (G - B) / (mx - mn) : mx === G ? 2 + (B - R) / (mx - mn) : 4 + (R - G) / (mx - mn)) * (Math.PI / 3)
              hx += Math.cos(h) * (mx - mn)
              hy += Math.sin(h) * (mx - mn)
            }
          }
        out.push({ held: e.getAttribute('data-liberated') !== 'true', s: s / n, hx, hy, l: l / n })
      }
      return out
    }, shot)
    const seen = await read(shot)
    for (const h of seen.filter((x) => x.held)) expect(h.s, 'a held region reads in colour').toBeGreaterThanOrEqual(0.2)
    const res = await read(landShot)
    const held = res.filter((x) => x.held), freed = res.filter((x) => !x.held)
    expect(held.length).toBeGreaterThan(0)
    const hue = (xs: typeof res) => Math.atan2(xs.reduce((a, x) => a + x.hy, 0), xs.reduce((a, x) => a + x.hx, 0)) * (180 / Math.PI)
    const lum = (xs: typeof res) => xs.reduce((a, x) => a + x.l, 0) / xs.length
    const dh = Math.abs(((hue(held) - hue(freed) + 540) % 360) - 180)
    const dl = Math.abs(lum(held) - lum(freed)) / Math.max(lum(held), lum(freed))
    expect(dh >= 30 || dl >= 0.15, `hue apart ${dh.toFixed(0)} deg, luminance apart ${(dl * 100).toFixed(0)}%`).toBe(true)
  })
}

// Plan item 279: each region's landmark reads at a glance: 48 px or more on a desktop, 28 px or more on a phone.
test("every region's landmark is large enough to read", async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Campaign' }).click()
  const marks = page.locator('.cmp-map .cmp-landmark')
  await expect(marks).toHaveCount(7)
  const sizes = await marks.evaluateAll((els) => els.map((e) => {
    const r = e.getBoundingClientRect()
    return { kind: e.getAttribute('data-landmark'), px: Math.max(r.width, r.height) }
  }))
  const min = page.viewportSize()!.width < 600 ? 28 : 48
  for (const s of sizes) expect(s.px, `${s.kind} ${s.px.toFixed(1)} px`).toBeGreaterThanOrEqual(min)
})

// Plan item 373: at a desktop the map's stops say where the campaign stands (locked, open and won differ by 20%+ in
// luminance), and Cath appears once: the presenter beside the map, her marker on it a leaf pin.
test('desktop: the map stops show locked, open and won apart, and one Cath', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'desktop layout')
  await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ version: 1, completed: ['fresh-meat'], tutorialDone: true })), KEY)
  await page.goto('/')
  await page.getByRole('button', { name: 'Campaign' }).click()
  await expect(page.locator('.cmp-map-cath [data-cath-marker]')).toHaveCount(1)
  const lum = await page.evaluate(() => {
    const L = (c: string) => {
      const v = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
      const s = c.startsWith('color(') ? v : v.map((x) => x / 255)
      const lin = s.map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
      return 0.2126 * lin[0]! + 0.7152 * lin[1]! + 0.0722 * lin[2]!
    }
    const of = (state: string) => L(getComputedStyle(document.querySelector(`.cmp-pin-${state} .cmp-pin-disc`)!).fill)
    return { done: of('done'), current: of('current'), ahead: of('ahead') }
  })
  const apart = (a: number, b: number) => Math.abs(a - b) / Math.max(a, b)
  expect(apart(lum.done, lum.current), JSON.stringify(lum)).toBeGreaterThanOrEqual(0.2)
  expect(apart(lum.done, lum.ahead), JSON.stringify(lum)).toBeGreaterThanOrEqual(0.2)
  expect(apart(lum.current, lum.ahead), JSON.stringify(lum)).toBeGreaterThanOrEqual(0.2)
})

// Plan item 373: at a desktop all six chapters sit in the rail with no scroll inside it, none cut at the fold: the
// open chapter's whole card, the others as tabs.
test('desktop: every chapter fits the rail, the open one whole', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'desktop layout')
  for (const [width, height] of [[1440, 900], [1280, 800]] as const) {
    for (const completed of [[], ['fresh-meat', 'word-of-mouth']]) {
      await page.setViewportSize({ width, height })
      await page.addInitScript(([k, c]) => localStorage.setItem(k as string, JSON.stringify({ version: 1, completed: c, tutorialDone: true })), [KEY, completed] as const)
      await page.goto('/')
      await page.getByRole('button', { name: 'Campaign' }).click()
      await expect(page.locator('.cmp-stop-next .cmp-vignette')).toBeVisible()
      // the cards rise in (600 ms); a card still moving counts toward the rail's overflow
      await page.waitForTimeout(900)
      const m = await page.evaluate(() => {
        const rail = document.querySelector('.cmp-path')!
        const r = rail.getBoundingClientRect()
        const cards = [...rail.querySelectorAll('.cmp-card')].map((c) => c.getBoundingClientRect())
        return { overflow: rail.scrollHeight - rail.clientHeight, cut: cards.filter((c) => c.top < r.top - 1 || c.bottom > Math.min(r.bottom, innerHeight) + 1).length, n: cards.length }
      })
      const what = `${width}x${height} ${completed.length} won`
      expect(m.n, what).toBe(6)
      expect(m.overflow, what).toBeLessThanOrEqual(1)
      expect(m.cut, what).toBe(0)
    }
  }
})

// Plan item 373: the arrow keys step between the chapters in the rail; Enter starts the focused one.
test('the arrow keys step between chapters', async ({ page }) => {
  await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ version: 1, completed: ['fresh-meat'], tutorialDone: true })), KEY)
  await page.goto('/')
  await page.getByRole('button', { name: 'Campaign' }).click()
  const cards = page.locator('.cmp-card')
  await cards.first().focus()
  await page.keyboard.press('ArrowDown')
  await expect(cards.nth(1)).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(cards.nth(2)).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(cards.nth(1)).toBeFocused()
})

// Plan item 522: every chapter card's words read whole at D (no goal or title cut to an ellipsis).
test('at D no chapter card cuts its words', async ({ page }) => {
  test.skip(page.viewportSize()!.width < 1024, 'the desktop chapter list')
  for (const [width, height] of [[1440, 900], [1280, 800]] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.getByRole('button', { name: 'Campaign' }).click()
    await expect(page.locator('.cmp-path .chapter-goal')).toHaveCount(6)
    const cut = await page.locator('.cmp-path').evaluate((p) =>
      [...p.querySelectorAll<HTMLElement>('.chapter-goal, .cmp-title')]
        .filter((e) => e.getClientRects().length && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1))
        .map((e) => e.textContent))
    expect(cut, `${width}`).toEqual([])
  }
})

// Plan item 573: on a 390x844 phone the chapters are a stack of letters filling the screen to its foot (no empty band
// under the stack), and a locked letter's teaser reads at 14 px or more. Plan item 610: Back to Title is a chevron in
// the header, clear of the map frame (it hung on the frame's foot).
test('phone 390x844: the letters fill to the foot, Back to Title in the header, locked teasers 14 px', async ({ page }) => {
  test.skip(page.viewportSize()!.width > 600, 'phone layout')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Campaign' }).click()
  const card = (await page.locator('.cmp-stop.is-open .cmp-card').boundingBox())!
  expect(844 - (card.y + card.height)).toBeLessThanOrEqual(24)
  const back = (await page.getByRole('button', { name: 'Back to Title' }).boundingBox())!
  const map = (await page.locator('.cmp-map').boundingBox())!
  expect(back.y + back.height).toBeLessThanOrEqual(map.y)
  expect(back.y).toBeGreaterThanOrEqual(0)
  for (const goal of await page.locator('.cmp-stop-locked:not(.cmp-stop-next) .chapter-goal').all())
    expect(await goal.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(14)
  expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight)).toBeLessThanOrEqual(0)
})

test('the map speaks the board: tiles with a body, held land under Hollowell wrap, freed land 1.5x as colourful', async ({ page }) => {
  // Plan item 580: each region is a board tile (an inked face on a tile body); held land carries the shrink-wrap,
  // freed land is in full market colour.
  await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ version: 1, completed: ['fresh-meat', 'word-of-mouth', 'growing-season'], tutorialDone: true })), KEY)
  await page.goto('/')
  await page.getByRole('button', { name: 'Campaign' }).click()
  await expect(page.locator('.cmp-map-edges polygon.cmp-map-edge')).toHaveCount(7)
  await page.waitForTimeout(1200)
  const wrap = await page.locator('.cmp-map-hex').evaluateAll((els) =>
    els.map((e) => [e.getAttribute('data-state'), Number(getComputedStyle(e.querySelector('.cmp-map-wrap')!).opacity)] as const),
  )
  for (const [state, o] of wrap) expect(o, String(state)).toBe(state === 'freed' ? 0 : 1)
  // the map's own paint: item 659's chapter ticket is an overlay that can lie over a hex's centre (item 666 places it
  // off the region names, which can put it over a freed tile), so it steps aside for the sample
  // (plan item 705: the numbered stops and their pointed-at ring are markers over a tile's centre too, and the ring's
  // gold swung Brindle Hills' sample by 0.02 with where the atlas sat; they step aside as well)
  await page.addStyleTag({ content: '.cmp-ticket, .cmp-ticket-lead, .cmp-pin { visibility: hidden !important; }' })
  const shot = (await page.screenshot()).toString('base64')
  const sat = await page.evaluate(async (shot) => {
    const img = new Image()
    img.src = `data:image/png;base64,${shot}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width
    c.height = img.height
    const g = c.getContext('2d')!
    g.drawImage(img, 0, 0)
    const by: Record<string, number[]> = {}
    for (const e of document.querySelectorAll('.cmp-map-hex')) {
      const r = e.querySelector('.cmp-map-ground')!.getBoundingClientRect()
      const rad = r.width * 0.3
      const d = g.getImageData(Math.round(r.x + r.width / 2 - rad), Math.round(r.y + r.height / 2 - rad), Math.round(rad * 2), Math.round(rad * 2)).data
      let s = 0
      for (let i = 0; i < d.length; i += 4) {
        const mx = Math.max(d[i]!, d[i + 1]!, d[i + 2]!)
        s += mx ? (mx - Math.min(d[i]!, d[i + 1]!, d[i + 2]!)) / mx : 0
      }
      ;(by[e.getAttribute('data-state')!] ??= []).push(s / (d.length / 4))
    }
    const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
    return { freed: mean(by.freed!), locked: mean(by.locked!) }
  }, shot)
  expect(sat.freed).toBeGreaterThanOrEqual(sat.locked * 1.5)
})

// Plan item 753: the moment is stored with the win, so a closing scene left mid-way still breaks the opened chapter's
// seal on the next visit, once: not again on a reload.
test('a first win left before the closing scene ends breaks the seal on the next visit, once', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1')
      localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: ['fresh-meat'], tutorialDone: true, pendingMoment: 'fresh-meat' }))
    }
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Campaign' }).click()
  await expect(page.locator('[data-seal-crack="word-of-mouth"]')).toHaveCount(1)
  await expect(page.locator('.cmp-map')).toHaveAttribute('data-phase', 'done', { timeout: 8000 })
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cathnivore:campaign:v1')!).pendingMoment)).toBeUndefined()
  await page.reload()
  await page.getByRole('button', { name: 'Campaign' }).click()
  await expect(page.locator('.cmp-map')).toHaveAttribute('data-phase', 'done')
  await expect(page.locator('.cmp-ribbon')).toHaveCount(0)
})

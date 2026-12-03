import { expect, test, type Page } from './own-gpu'
import { corkGap } from './cork-probe'

// Plan item 690: the case briefing is a staged case board, not a loading page. No percentage; every box on the
// survey sheet named; the next name, the objective and Cath each a pinned card (200 px+ at D); on an upright phone
// the three stack down the screen with nothing clipped.

type Box = { x: number; y: number; width: number; height: number }

async function open(page: Page, vp: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(vp)
  await page.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?front=loading&shot')
  await expect(page.locator('#loading:not([hidden]) .ld-name')).toHaveText('Julian Crisp', { timeout: 120_000 })
}

const inside = (b: Box, w: number, h: number) => b.x >= 0 && b.y >= 0 && b.x + b.width <= w + 1 && b.y + b.height <= h + 1

test('at D the briefing is three pinned cards and a labelled sheet, with no percentage', async ({ page }) => {
  test.setTimeout(180_000)
  await open(page, { width: 1440, height: 900 })
  await expect(page.locator('#loading.has-map')).toHaveCount(1, { timeout: 60_000 })
  expect(await page.locator('#loading').evaluate((e) => /%/.test(e.textContent ?? ''))).toBe(false)
  for (const sel of ['.ld-still', '.ld-obj', '.ld-print']) {
    const card = page.locator(`#loading ${sel}`)
    const b = (await card.boundingBox())!
    expect(b.width, sel).toBeGreaterThanOrEqual(200)
    expect(inside(b, 1440, 900), sel).toBe(true)
    await expect(card.locator('.ld-pin').first()).toBeVisible()
  }
  await expect(page.locator('#loading .ld-obj')).toContainText('Objective')
  // every box drawn on the sheet that is not a block of buildings (the flyover deck, wings) carries a name over it
  const unnamed = await page.locator('#loading .ld-map svg').evaluate((svg) => {
    const texts = [...svg.querySelectorAll('.dmap-labels .dmap-t')].filter((t) => getComputedStyle(t).display !== 'none').map((t) => t.getBoundingClientRect())
    return [...svg.querySelectorAll('.dmap-flyover, .dmap-wing, .dmap-walls')].filter((r) => {
      const b = r.getBoundingClientRect()
      return !texts.some((t) => t.left >= b.left - 1 && t.right <= b.right + 1 && t.top >= b.top - 1 && t.bottom <= b.bottom + 1)
    }).map((r) => r.getAttribute('class'))
  })
  expect(unnamed).toEqual([])
  // the load is the pencil route on the sheet (drawn as far as the held share), and the string runs through the pins
  expect(await page.locator('#loading .ld-route').count()).toBe(1)
  expect(await page.locator('#loading .ld-string-red').getAttribute('d')).toMatch(/M.*Q.*M.*Q/)
  // Plan item 705: the string ends under her photograph (into the print's top pin it ran across her face), and The List
  // is a slip pinned under the print, not type alone in the corner
  const d = (await page.locator('#loading .ld-string-red').getAttribute('d'))!
  const end = d.trim().split(/\s+/).slice(-2).map(Number)
  const photo = (await page.locator('#loading .ld-photo').boundingBox())!
  expect(end[1]!, 'the string ends below her photograph').toBeGreaterThanOrEqual(photo.y + photo.height - 2)
  const print = (await page.locator('#loading .ld-print').boundingBox())!
  const list = (await page.locator('#loading .ld-corner').boundingBox())!
  expect(list.y - (print.y + print.height), 'The List pinned under her print').toBeLessThanOrEqual(60)
  expect(list.y).toBeGreaterThanOrEqual(print.y + print.height)
  await expect(page.locator('#loading .ld-corner .ld-pin')).toBeVisible()
  // Plan item 721: the names set on the water sit on a paper plate, and the canal's clears the flyover deck
  const water = await page.locator('#loading .ld-map svg').evaluate((svg) => {
    const r = (s: string) => svg.querySelector(s)?.getBoundingClientRect()
    const canal = r('.ld-water-t')!
    const fly = r('.dmap-flyover')!
    const plated = [...svg.querySelectorAll('.ld-water-t, .ld-flood-t')].every((t) => t.previousElementSibling?.classList.contains('ld-plate'))
    return { plated, clear: canal.bottom < fly.top || canal.top > fly.bottom }
  })
  expect(water).toEqual({ plated: true, clear: true })
})

test('on an upright phone the still, the objective and Cath stack down the screen, none clipped', async ({ page }) => {
  test.setTimeout(180_000)
  await open(page, { width: 390, height: 844 })
  expect(await page.locator('#loading').evaluate((e) => /%/.test(e.textContent ?? ''))).toBe(false)
  const box = async (sel: string) => (await page.locator(`#loading ${sel}`).boundingBox())!
  const still = await box('.ld-still')
  const obj = await box('.ld-obj')
  const print = await box('.ld-print')
  const name = await box('.ld-name')
  for (const [sel, b] of [['still', still], ['objective', obj], ['print', print]] as const) expect(inside(b, 390, 844), sel).toBe(true)
  // the objective under the still, clear of her photograph, and all three above the name
  expect(obj.y).toBeGreaterThan(still.y + still.height * 0.8)
  expect(obj.x + obj.width).toBeLessThanOrEqual(print.x + 2)
  for (const b of [still, obj, print]) expect(b.y + b.height).toBeLessThanOrEqual(name.y)
  // her line reads whole (typed in; a still frame shows all of it)
  await expect(page.locator('#loading .ld-lore')).toHaveAttribute('aria-label', /I mean to be there first/)
})

test('at D the clinic sheet names its walled floor too', async ({ page }) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?front=loading-travel&shot')
  await expect(page.locator('#loading.has-map .ld-map svg')).toHaveCount(1, { timeout: 120_000 })
  const t = page.locator('#loading .ld-walls-t')
  await expect(t).toHaveText('THE CANDOR CLINIC')
  const tb = (await t.boundingBox())!
  const wb = (await page.locator('#loading .dmap-walls').boundingBox())!
  expect(tb.x >= wb.x - 1 && tb.x + tb.width <= wb.x + wb.width + 1 && tb.y >= wb.y - 1 && tb.y + tb.height <= wb.y + wb.height + 1).toBe(true)
  expect(tb.height).toBeGreaterThanOrEqual(60)
})

// Plan item 755: the briefing lies in her office, not over a void: a window strip, a cork wall and the desk's edge
// behind the cards (three materials), and the cards dealt one after another (still, objective, sheet, her print).
test('the briefing sits on a window, cork wall and desk, and its cards are dealt in order', async ({ page }) => {
  test.setTimeout(180_000)
  await open(page, { width: 1440, height: 900 })
  const set = await page.locator('#loading .ld-set').evaluate((s) =>
    ['.ld-window', '.ld-cork', '.ld-desk'].map((sel) => {
      const e = s.querySelector(sel)!
      const r = e.getBoundingClientRect()
      return { sel, h: r.height, w: r.width, bg: getComputedStyle(e).backgroundImage }
    }),
  )
  for (const p of set) {
    expect(p.w, p.sel).toBeGreaterThan(1000)
    expect(p.h, p.sel).toBeGreaterThan(40)
    expect(p.bg, p.sel).not.toBe('none')
  }
  expect(new Set(set.map((p) => p.bg)).size).toBe(3)
  // the papers stand over the set, not under it
  const z = await page.locator('#loading').evaluate((root) => {
    const at = (sel: string) => [...root.children].findIndex((c) => c.matches(sel) || !!c.querySelector(sel))
    return { set: at('.ld-set'), board: at('.ld-board'), file: at('.ld-file') }
  })
  expect(z.set).toBeLessThan(z.board)
  expect(z.set).toBeLessThan(z.file)
  // (?shot holds the cards still, so the deal is read from the stylesheet's own rules)
  const delays = await page.evaluate(() => {
    const rules = [...document.styleSheets].flatMap((sh) => {
      try {
        return [...sh.cssRules]
      } catch {
        return []
      }
    }) as CSSStyleRule[]
    return ['.ld-still', '.ld-obj', '.ld-map', '.ld-print'].map((sel) => {
      const r = rules.find((x) => x.selectorText === sel && x.style.animationDelay)
      return r ? parseFloat(r.style.animationDelay) * (r.style.animationDelay.endsWith('ms') ? 1 : 1000) : NaN
    })
  })
  for (let i = 1; i < delays.length; i++) expect(delays[i]!, `card ${i} after card ${i - 1}`).toBeGreaterThan(delays[i - 1]!)
})

// Plan item 755: each print lands with its pin's tock (one per card, counted on `data-landed`), and reduced motion
// fades the prints in where they lie instead of dropping them.
test('the prints land one by one, and reduced motion fades them in', async ({ page }) => {
  test.setTimeout(180_000)
  await open(page, { width: 1440, height: 900 })
  // (?shot holds the deal still: let it play)
  await page.locator('#loading').evaluate((r) => r.classList.remove('is-still'))
  await expect(page.locator('#loading')).toHaveAttribute('data-landed', '4', { timeout: 15_000 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const names = await page.locator('#loading').evaluate((r) =>
    ['.ld-still', '.ld-obj', '.ld-print', '.ld-map'].map((s) => getComputedStyle(r.querySelector(s)!).animationName),
  )
  expect(names).toEqual(['ld-deal-fade', 'ld-deal-fade', 'ld-deal-fade', 'none'])
})

// Plan item 762: the route map is an inked street plan: building footprints, the canal in blue-black ink (not the
// street's paper), at least six landmarks named beside their glyphs, a fold and a stamp, and her route in red grease
// pencil that strokes on after the prints land (drawn at once in a still or under reduced motion).
test('the route map is an inked street plan, and her route strokes on', async ({ page }) => {
  test.setTimeout(180_000)
  await open(page, { width: 1440, height: 900 })
  await expect(page.locator('#loading.has-map')).toHaveCount(1, { timeout: 60_000 })
  const map = await page.locator('#loading .ld-map svg').evaluate((svg) => {
    const shown = (e: Element) => getComputedStyle(e).display !== 'none'
    const fill = (s: string) => getComputedStyle(svg.querySelector(s)!).fill
    return {
      plots: svg.querySelectorAll('.dmap-plot').length,
      names: [...svg.querySelectorAll('.dmap-labels .dmap-t-landmark, .dmap-labels .dmap-t-exit')].filter(shown).map((t) => t.textContent),
      glyphs: svg.querySelectorAll('.dmap-glyph').length,
      water: fill('.dmap-water'),
      road: fill('.dmap-road'),
      fold: svg.querySelectorAll('.dmap-fold').length,
      stamp: svg.querySelector('.dmap-stamp')?.textContent ?? '',
      route: getComputedStyle(svg.querySelector('.ld-route')!).stroke,
      red: getComputedStyle(svg.querySelector('.dmap-cath')!).fill,
    }
  })
  expect(map.plots).toBeGreaterThanOrEqual(12)
  expect(map.names.length).toBeGreaterThanOrEqual(6)
  expect(map.glyphs).toBeGreaterThanOrEqual(6)
  expect(map.water).not.toBe(map.road)
  expect(map.fold).toBe(2)
  expect(map.stamp).toContain('SURVEYED')
  expect(map.route).toBe(map.red)
  // every landmark name readable at 13 px and off the street (east of the canal)
  const names = await page.locator('#loading .ld-map svg').evaluate((svg) => {
    // (in the sheet's own metres: the sheet is pinned at a tilt, so screen boxes lean)
    const canal = [...svg.querySelectorAll<SVGGraphicsElement>('.dmap-water')].map((w) => w.getBBox()).sort((a, b) => b.height - a.height)[0]!
    return [...svg.querySelectorAll<SVGGraphicsElement>('.dmap-labels .dmap-t-landmark, .dmap-labels .dmap-t-exit')].map((t) => {
      const b = t.getBBox()
      return { text: t.textContent, h: t.getBoundingClientRect().height, east: b.x >= canal.x + canal.width || `${b.x} < ${canal.x + canal.width}` }
    })
  })
  for (const n of names) expect(n.east, n.text!).toBe(true)
  for (const n of names) expect(n.h).toBeGreaterThanOrEqual(13)
  // the stroke: still under ?shot; let the board play and the route's reveal animates, ending fully drawn
  const reveal = page.locator('#loading .ld-route-reveal')
  expect(await reveal.evaluate((e) => getComputedStyle(e).animationName)).toBe('none')
  await page.locator('#loading').evaluate((r) => r.classList.remove('is-still'))
  const offsets: number[] = []
  for (let i = 0; i < 8; i++) {
    offsets.push(await reveal.evaluate((e) => parseFloat(getComputedStyle(e).strokeDashoffset)))
    await page.waitForTimeout(250)
  }
  expect(await reveal.evaluate((e) => getComputedStyle(e).animationName)).toBe('ld-string-in')
  expect(Math.max(...offsets)).toBeGreaterThan(0.5)
  await expect.poll(() => reveal.evaluate((e) => parseFloat(getComputedStyle(e).strokeDashoffset)), { timeout: 5000 }).toBeLessThan(0.01)
  // reduced motion draws it at once
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await reveal.evaluate((e) => getComputedStyle(e).animationName)).toBe('none')
})

// Plan item 766 (critique plan1129a): the furled umbrella lies on the desk on any frame (on a short landscape phone it
// overhung the desk's top edge) and never meets the cup's ring (on a phone its tip ran into it).
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test(`the umbrella lies on the desk, clear of the cup ring, at ${vp.width}x${vp.height}`, async ({ page }) => {
    test.setTimeout(180_000)
    await open(page, vp)
    const m = await page.evaluate(() => {
      const q = (s: string) => document.querySelector(`#loading ${s}`)!.getBoundingClientRect()
      const b = q('.ld-brolly'), d = q('.ld-desk'), g = q('.ld-ring')
      return { l: b.left, t: b.top, r: b.right, btm: b.bottom, dt: d.top, db: d.bottom, meet: !(g.right <= b.left || g.left >= b.right || g.bottom <= b.top || g.top >= b.bottom) }
    })
    expect(m.t).toBeGreaterThanOrEqual(m.dt)
    expect(m.btm).toBeLessThanOrEqual(m.db)
    expect(m.l).toBeGreaterThanOrEqual(0)
    expect(m.r).toBeLessThanOrEqual(vp.width)
    expect(m.meet).toBe(false)
  })
}

// Plan item 810: the case board filled. At D the next name's evidence (a cutting, her card, a scrawl, the slip she
// lifted and a print of the place) is pinned into the cork's gaps: no bare cork 200 x 120 px or more (a pixel probe
// on the cork's colour; 600 x 120 under the sheet before), every scrap on screen and clear of the type and the cards.
// The phone layouts keep their three cards.
test('at D the evidence fills the cork, clear of the type and the cards', async ({ page }) => {
  test.setTimeout(180_000)
  await open(page, { width: 1440, height: 900 })
  await expect(page.locator('#loading.has-map')).toHaveCount(1, { timeout: 60_000 })
  await page.waitForTimeout(500)
  const scraps = ['.ld-clip', '.ld-card', '.ld-note', '.ld-slip', '.ld-snap']
  for (const sel of scraps) await expect(page.locator(`#loading ${sel}`), sel).toBeVisible()
  await expect(page.locator('#loading .ld-slip')).toContainText('Harbour Water Taxi')
  await expect(page.locator('#loading .ld-clip-head')).toHaveText('Water taxi fares double, again')
  const clash = await page.locator('#loading').evaluate((root, scraps) => {
    const box = (e: Element) => {
      if (e.matches('.ld-place, .ld-name')) {
        const r = document.createRange()
        r.selectNodeContents(e)
        return r.getBoundingClientRect()
      }
      return e.getBoundingClientRect()
    }
    const over = (a: DOMRect, b: DOMRect) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
    const type = [...root.querySelectorAll('.ld-place, .ld-name, .ld-lore, .ld-photo, .ld-still svg')].map(box)
    return scraps.flatMap((sel) => {
      const b = root.querySelector(sel)!.getBoundingClientRect()
      const out = b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight
      return [...(out ? [`${sel} off screen`] : []), ...type.filter((t) => over(b, t) > 0).map(() => `${sel} over the type or a face`)]
    })
  }, scraps)
  expect(clash).toEqual([])
  const { widest } = await corkGap(page)
  expect(widest.w, `bare cork ${JSON.stringify(widest)}`).toBeLessThan(200)
})

test('on an upright phone and a phone held sideways the evidence stays off', async ({ page }) => {
  test.setTimeout(180_000)
  for (const vp of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
    await open(page, vp)
    for (const sel of ['.ld-clip', '.ld-card', '.ld-note', '.ld-slip', '.ld-snap']) await expect(page.locator(`#loading ${sel}`), `${sel} at ${vp.width}`).toBeHidden()
  }
})

// Plan item 810: the sheet inked by hand: the buildings filled in ink (not the full map's hatch), three rain stains
// under the ink, and three of her notes in grease pencil, each 13 px or more and clear of the names and the marks.
test('at D the sheet is inked: filled buildings, rain stains and her notes', async ({ page }) => {
  test.setTimeout(180_000)
  await open(page, { width: 1440, height: 900 })
  await expect(page.locator('#loading.has-map')).toHaveCount(1, { timeout: 60_000 })
  await page.waitForTimeout(500)
  const sheet = await page.locator('#loading .ld-map svg').evaluate((svg) => {
    const fills = [...svg.querySelectorAll('.dmap-plot')].map((p) => getComputedStyle(p).fill)
    const notes = [...svg.querySelectorAll('.ld-scrawl-t')].map((t) => t.getBoundingClientRect())
    const names = [...svg.querySelectorAll('.dmap-labels .dmap-t, .dmap-glyph, .dmap-goal, .dmap-cath')]
      .filter((e) => getComputedStyle(e).display !== 'none')
      .map((e) => e.getBoundingClientRect())
    const over = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
    return {
      hatched: fills.filter((f) => f.includes('url(')).length,
      plots: fills.length,
      stains: svg.querySelectorAll('.ld-stain').length,
      notes: notes.length,
      small: notes.filter((r) => r.height < 13).length,
      clash: notes.filter((n) => names.some((b) => over(n, b))).length,
    }
  })
  expect(sheet.plots).toBeGreaterThan(5)
  expect(sheet.hatched).toBe(0)
  expect(sheet.stains).toBe(3)
  expect(sheet.notes).toBe(3)
  expect(sheet.small).toBe(0)
  expect(sheet.clash).toBe(0)
})

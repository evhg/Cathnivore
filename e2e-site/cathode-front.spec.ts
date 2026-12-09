import { expect, test, type Page } from './own-gpu'

// CATHODE C13 (docs/design/cathode-combat.md S9): the front door. One focus for every input, fixed slots with a
// tick on each move, and starting the game is a camera move into the street: no navigation, no reload.

type Front = { cathodeFront?: { ready: boolean; ticks: number }; cathode?: { stats: { frames: number } }; marker?: number }

async function open(page: Page, touch: boolean, q = ''): Promise<void> {
  if (touch) await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => {
    localStorage.clear()
    localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' }))
  })
  await page.goto(`/nightshift/?rs=0.5${q}`)
  await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 120_000 })
}

test.describe('CATHODE front door', () => {
  test('the menu keeps fixed slots, wraps, ticks on every move, and Escape disarms', async ({ page, hasTouch }) => {
    test.setTimeout(180_000)
    await open(page, hasTouch)
    const items = page.locator('#menu .menu-item')
    await expect(items).toHaveCount(5)
    // No save (plan item 536): CONTINUE is absent (off and hidden; focus steps over it); focus starts on NEW CASE.
    await expect(page.locator('#btn-continue')).toBeDisabled()
    await expect(page.locator('#btn-continue')).toBeHidden()
    await expect(page.locator('#btn-begin')).toHaveClass(/is-focus/)
    const ticks = () => page.evaluate(() => (window as unknown as Front).cathodeFront!.ticks)
    const t0 = await ticks()
    await page.keyboard.press('ArrowUp')
    await expect(page.locator('#btn-credits')).toHaveClass(/is-focus/)
    await page.keyboard.press('s')
    await expect(page.locator('#btn-begin')).toHaveClass(/is-focus/)
    // Plan item 12: CASE BOARD is live on a fresh save, as a teaser: five blank prints and one open lead.
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('#btn-cases')).toHaveClass(/is-focus/)
    await expect(page.locator('#menu-hint')).toHaveText(/BEA'S WALL/)
    await page.keyboard.press('Enter')
    await expect(page.locator('.case-board')).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('.case-print.is-locked')).toHaveCount(5)
    await expect(page.locator('.case-list .case-flag')).toHaveText(['Open lead'])
    await expect(page.locator('.case-board .btn-primary')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.locator('.case-board .btn-primary')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.locator('.case-board')).toHaveCount(0, { timeout: 30_000 })
    // The menu takes focus back on the next task (main.ts openCases), so wait for it before moving.
    await expect(page.locator('#btn-cases')).toBeFocused({ timeout: 30_000 })
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('#btn-settings')).toHaveClass(/is-focus/)
    expect((await ticks()) - t0).toBe(4)
    await expect(page.locator('#menu-hint')).toHaveText(/GRAPHICS/)
    // Settings opens and Escape brings the menu back with its focus.
    await page.keyboard.press('Enter')
    await expect(page.locator('#dlg-settings')).toBeVisible({ timeout: 30_000 })
    await page.keyboard.press('Escape')
    await expect(page.locator('#dlg-settings')).toBeHidden({ timeout: 30_000 })
    await expect(page.locator('#btn-settings')).toHaveClass(/is-focus/)
    // CREDITS: who made it, nothing of the story, and Escape goes back (S9.1).
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('#btn-credits')).toHaveClass(/is-focus/)
    await page.keyboard.press('Enter')
    await expect(page.locator('.front-credits')).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('.front-credits')).not.toContainText(/crossed off|Gone|Silent at last/)
    await page.keyboard.press('Escape')
    await expect(page.locator('.front-credits')).toHaveCount(0, { timeout: 30_000 })
    await expect(page.locator('#btn-credits')).toHaveClass(/is-focus/)
    // Tab leaves the roving menu for the next control, not the page body: The List's prints (tab stops since item
    // 169) or the Games link.
    await page.keyboard.press('Tab')
    await expect
      .poll(() => page.evaluate(() => { const a = document.activeElement; return !!a && a !== document.body && !!a.closest('.front-back, li.mug') }))
      .toBe(true)
    // The subtitle and The List come from progress.
    await expect(page.locator('#title-sub')).toHaveText('HOLLOWELL PROPER · 2079 · 5 NAMES LEFT')
    // The next name, then the unreached ones as a count (C13T: no grey skeleton bars).
    await expect(page.locator('#the-list li')).toHaveCount(2)
    await expect(page.locator('#the-list li.is-more')).toHaveText('4 more names')
  })

  test('New Case pushes into the street and names the area, with no navigation', async ({ page, hasTouch }) => {
    test.setTimeout(400_000)
    await open(page, hasTouch, '&class=ghost')
    await page.evaluate(() => ((window as unknown as Front).marker = 7))
    await page.locator('#btn-begin').focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('#area-title')).toBeVisible({ timeout: 300_000 })
    await expect(page.locator('#area-name')).toHaveText('THE FISH MARKET')
    await page.waitForFunction(() => ((window as unknown as Front).cathode?.stats.frames ?? 0) >= 1, null, { timeout: 120_000 })
    // The same document: the push handed the street to the game instead of loading a page.
    expect(await page.evaluate(() => (window as unknown as Front).marker)).toBe(7)
    await expect(page.locator('#screen-title')).toBeHidden()
  })
})

// Plan item 40: on a fresh profile the gate is the front door, and the hook says so once it has painted.
test('cathodeFront.ready fires at the 18+ gate on a fresh profile', async ({ page }) => {
  test.setTimeout(180_000)
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.clear())
  await page.goto('/nightshift/?rs=0.5')
  await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 120_000 })
  await expect(page.locator('#screen-gate')).toBeVisible()
})

// Plan item 74: at the gate the focus dash keeps a gutter from the screen's edge, every line of the plate is
// inside the viewport, and the loading line is a real line (at least 2 px by 150 px), not a hairline.
test('the 18+ gate keeps its marks off the screen edge, and the loading line is legible', async ({ page }) => {
  test.setTimeout(180_000)
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.clear())
  await page.goto('/nightshift/?rs=0.5')
  await expect(page.locator('#screen-gate')).toBeVisible({ timeout: 120_000 })
  const r = await page.evaluate(() => {
    const tile = document.querySelector('.gate-tile')!
    const t = tile.getBoundingClientRect()
    const dashLeft = t.left + parseFloat(getComputedStyle(tile, '::before').left)
    const plate = [...document.querySelectorAll<HTMLElement>('#screen-gate .gate-plate *')].map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0)
    // The boot line leaves the page once the street is built (plan item 89); its size while it shows is what counts.
    const line = document.getElementById('front-building')!
    line.hidden = false
    const bar = line.getBoundingClientRect()
    return { dashLeft, minLeft: Math.min(...plate.map((b) => b.left)), maxRight: Math.max(...plate.map((b) => b.right)), barW: bar.width, barH: bar.height }
  })
  expect(r.dashLeft).toBeGreaterThanOrEqual(8)
  expect(r.minLeft).toBeGreaterThanOrEqual(8)
  expect(r.maxRight).toBeLessThanOrEqual(page.viewportSize()!.width - 8)
  expect(r.barH).toBeGreaterThanOrEqual(2)
  expect(r.barW).toBeGreaterThanOrEqual(150)
})

// Plan item 40: the critique's front-door bugs. The class-pick still shows no title menu under it; on an upright
// phone the hold bar is pinned on screen with a "more below" cue that goes once the sheet is read to its end;
// held sideways, the case board shows its first lead and Back on the first screen.
test.describe('CATHODE front door fits (plan item 40)', () => {
  test('class pick: no menu under the still, and the phone pins the hold bar on one screen', async ({ page, hasTouch }) => {
    test.setTimeout(180_000)
    if (hasTouch) await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/nightshift/?shot')
    await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
    await page.goto('/nightshift/?front=classpick&shot&t=8&class=ghost&rs=0.5')
    await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 120_000 })
    await expect(page.locator('#screen-title')).toBeHidden()
    const hold = page.locator('.cp-hold')
    await expect(hold).toBeVisible()
    const vh = page.viewportSize()!.height
    const box = await hold.boundingBox()
    expect(box!.y + box!.height).toBeLessThanOrEqual(vh + 1)
    if (!hasTouch) return
    // Plan item 125 replaced item 40's scroll: the whole file fits one screen, so there is no 'more below' cue,
    // and the last of the sheet (the skill trees) sits above the pinned bar, not under it.
    await expect(page.locator('.cp')).not.toHaveClass(/cp-more/)
    expect(await page.locator('.cp').evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1)
    await expect.poll(() => page.locator('.cp-cue').evaluate((e) => (getComputedStyle(e).display === 'none' ? 0 : Number(getComputedStyle(e).opacity)))).toBeLessThan(0.1)
    const last = await page.locator('.cp-tree').last().boundingBox()
    const bar = await page.locator('.cp-foot').boundingBox()
    expect(last!.y + last!.height).toBeLessThanOrEqual(bar!.y + 26)
  })

  test('case board held sideways: the first lead and Back show on the first screen', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'the sideways phone')
    test.setTimeout(180_000)
    await open(page, true)
    await page.locator('#btn-cases').click()
    await expect(page.locator('.case-board')).toBeVisible({ timeout: 30_000 })
    for (const sel of ['.case-list li >> nth=0', '.case-board .btn-primary']) {
      const b = await page.locator(sel).boundingBox()
      expect(b, sel).not.toBeNull()
      expect(b!.y + b!.height, sel).toBeLessThanOrEqual(391)
      expect(b!.y, sel).toBeGreaterThanOrEqual(0)
    }
  })
})

// Plan item 69: the office load is Cath's office over the office's own key art, not Crisp's market file.
test('the office loading card names the office over its own key art, inside the viewport', async ({ page }) => {
  // The name waits up to 120 s for a cold build under a loaded runner; the test's own budget has to cover that.
  test.setTimeout(180_000)
  await page.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?front=loading-office&shot')
  const name = page.locator('#loading:not([hidden]) .ld-name')
  await expect(name).toHaveText('Cath’s office', { timeout: 120_000 })
  await expect(page.locator('#loading .ld-place')).toContainText('BETWEEN CASES')
  expect(await page.locator('#loading .ld-img').evaluate((e) => getComputedStyle(e).backgroundImage)).toMatch(/keyart\/office\.webp/)
  const vp = page.viewportSize()!
  for (const sel of ['.ld-name', '.ld-lore', '.ld-corner']) {
    const b = (await page.locator(`#loading ${sel}`).boundingBox())!
    expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= vp.width + 1 && b.y + b.height <= vp.height + 1, sel).toBe(true)
  }
})

// Plan item 82: no letterbox on the front door. The street runs full-bleed; the 2.39:1 bars read as dead black
// bands (42 px at P, 45 px at D).
test('the front door has no letterbox bars at P and D', async ({ page }) => {
  test.setTimeout(120_000)
  for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(vp)
    await page.goto('/nightshift/?shot')
    await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
    await page.goto('/nightshift/?front=title&shot&quality=phone')
    const bands = await page.evaluate(() =>
      [...document.querySelectorAll('#front-bars i')].map((i) => Math.round(i.getBoundingClientRect().height)),
    )
    expect(bands.every((h) => h <= 8), `bands ${bands.join(',')} at ${vp.width}`).toBe(true)
  }
})

// Plan item 82: on an upright phone she stood in the lower right, clear of the menu. Plan item 148 framed her whole,
// umbrella to shoes; plan item 526 frames her waist up instead, one composed portrait right of the menu plate: her
// head and face on screen, the face clear of every menu entry and above The List's photo strip, her body off the
// plate, the scene's key light named on the canvas, and the neon blade with its backlit rain.
test('upright, she stands chest up beside the menu, her face clear of it and of The List', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'the upright phone framing')
  test.setTimeout(200_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?front=title&shot&t=8&quality=phone')
  await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
  await expect(page.locator('canvas[data-key-light="neon"]')).toHaveCount(1)
  type B = { left: number; top: number; right: number; bottom: number }
  const m = await page.evaluate(() => {
    const box = (e: Element) => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom } }
    const scene = (window as unknown as { cathodeFront: { scene(): { figureBox(): B; faceBox(): B } | null } }).cathodeFront.scene()
    return {
      rows: [...document.querySelectorAll('#menu button, #menu a')].map(box).filter((r) => r.right > r.left),
      plate: box(document.querySelector('.menu')!),
      wall: box(document.querySelector('#the-list-wall')!),
      body: (scene as unknown as { figureBox(body: boolean): B }).figureBox(true),
      mugs: [...document.querySelectorAll('#the-list-wall .mug')].map(box).filter((r) => r.right > r.left),
      fig: scene!.figureBox(),
      face: scene!.faceBox(),
      // Plan item 258: the neon sign's box on screen (it was item 148's blade behind her head), and its backlit rain.
      neon: (scene as unknown as { neonBox(): B }).neonBox(),
      drops: (() => {
        const w = (scene as unknown as { world: { scene: { getObjectByName(n: string): { geometry?: { instanceCount?: number } } | undefined } } }).world
        return w.scene.getObjectByName('front-neon-rain')?.geometry?.instanceCount ?? 0
      })(),
    }
  })
  const hits = (a: B, b: B) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
  expect(m.mugs.length).toBeGreaterThan(0)
  // Plan item 606: the upright title frames her, not her umbrella: the canopy may crop at the top; her body stays whole
  expect(m.body.top, JSON.stringify(m.body)).toBeGreaterThanOrEqual(0)
  // her head keeps off the menu plate (item 526: the plate keeps to a narrower column; item 776 framed her chest up,
  // so her shoulder may pass behind the plate, her face never)
  expect(hits(m.face, m.plate), JSON.stringify({ face: m.face, plate: m.plate })).toBe(false)
  // her face whole on screen, clear of every menu entry and mugshot, above the photo strip
  expect(m.face.left).toBeGreaterThanOrEqual(0)
  expect(m.face.right).toBeLessThanOrEqual(390)
  expect(m.face.bottom, JSON.stringify({ face: m.face, wall: m.wall })).toBeLessThanOrEqual(m.wall.top)
  for (const r of [...m.rows, ...m.mugs]) expect(hits(m.face, r), JSON.stringify({ face: m.face, r })).toBe(false)
  // a portrait, not a figurine: her face is a real presence on the phone
  expect(m.face.bottom - m.face.top).toBeGreaterThan(110)
  // Plan item 258: the sign hangs under the menu, left of her: it meets her figure box under 5%, stays off every
  // menu entry and mugshot, on screen and big enough to read; rain falls through its light.
  const over = (a: B, b: B) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
  const area = (a: B) => (a.right - a.left) * (a.bottom - a.top)
  expect(over(m.neon, m.fig) / area(m.fig), JSON.stringify({ neon: m.neon, fig: m.fig })).toBeLessThan(0.05)
  for (const r of [...m.rows, ...m.mugs]) expect(hits(m.neon, r), JSON.stringify({ neon: m.neon, r })).toBe(false)
  expect(m.neon.left).toBeGreaterThanOrEqual(0)
  // (plan item 776: 72, was 100: chest up her coat takes more of the band, which item 652's Ledger tab covers anyway)
  expect(m.neon.right - m.neon.left).toBeGreaterThan(72)
  expect(m.drops).toBeGreaterThan(100)
})

// Plan item 258: on the desktop title and on the class pick at both sizes the sign stands clear of her figure, on
// screen and readable, off the pick's columns.
test('the neon sign reads clear of her on the title and the class pick', async ({ page, hasTouch }) => {
  test.setTimeout(300_000)
  type B = { left: number; top: number; right: number; bottom: number }
  const [w, h] = hasTouch ? [390, 844] : [1440, 900]
  await page.setViewportSize({ width: w, height: h })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  for (const front of hasTouch ? ['classpick'] : ['title', 'classpick']) {
    await page.goto(`/nightshift/?front=${front}&shot&t=8&class=ghost&quality=phone`)
    await page.waitForFunction(() => !!(window as unknown as { cathodeFront?: { scene?(): unknown } }).cathodeFront?.scene?.(), null, { timeout: 150_000 })
    await page.waitForTimeout(1500)
    const m = await page.evaluate(() => {
      const scene = (window as unknown as { cathodeFront: { scene(): { neonBox(): B; figureBox(): B } } }).cathodeFront.scene()
      const cols = innerWidth < 600 ? [] : [...document.querySelectorAll('.cp-left, .cp-sheet')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0)
      return { neon: scene.neonBox(), fig: scene.figureBox(), cols: cols.map((r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom })) }
    })
    const over = (a: B, b: B) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
    const area = (a: B) => (a.right - a.left) * (a.bottom - a.top)
    const msg = JSON.stringify({ front, ...m })
    expect(over(m.neon, m.fig) / area(m.fig), msg).toBeLessThan(0.05)
    expect(m.neon.left, msg).toBeGreaterThanOrEqual(0)
    expect(m.neon.right, msg).toBeLessThanOrEqual(w)
    expect(m.neon.top, msg).toBeGreaterThanOrEqual(0)
    expect(m.neon.right - m.neon.left, msg).toBeGreaterThan(80)
    for (const c of m.cols) expect(over(m.neon, c) / area(m.neon), msg).toBeLessThan(0.1)
  }
})


// Plan items 159 and 536: the menu is lit by the keys (the lit row follows the arrows within 250 ms), Continue is absent with no save, at D its
// ground is opaque paper with a grease-pencil stroke under the lit entry, and upright the plate stays clear of her body.
test('the front menu: lit by the keys, no dead Continue, paper at D, clear of her upright', async ({ page, hasTouch }) => {
  test.setTimeout(200_000)
  const upright = hasTouch
  await page.setViewportSize(upright ? { width: 390, height: 844 } : { width: 1440, height: 900 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })) })
  await page.goto('/nightshift/?front=title&shot&t=8&quality=phone')
  await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
  // Plan item 536 (reverses item 159's reserved row): with no save Continue is absent, not a dead row.
  const cont = page.locator('#btn-continue')
  await expect(cont).toHaveAttribute('aria-disabled', 'true')
  await expect(cont).toBeHidden()
  await expect(page.locator('#menu')).toHaveAttribute('data-lit', 'new')
  if (!upright) {
    // At D the menu is the paper's index: an opaque newsprint ground, no see-through glass.
    const ground = await page.locator('#menu').evaluate((e) => {
      const cs = getComputedStyle(e)
      return { bg: cs.backgroundColor, blur: cs.backdropFilter }
    })
    expect(/rgba|\/|transparent/.test(ground.bg), JSON.stringify(ground)).toBe(false) // opaque (rgb() or color(srgb ...), no alpha)
    expect(ground.blur === 'none' || ground.blur === '', JSON.stringify(ground)).toBe(true)
  }
  await page.locator('#btn-begin').focus()
  for (const next of ['cases', 'settings']) {
    const t0 = Date.now()
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('#menu')).toHaveAttribute('data-lit', next, { timeout: 250 })
    expect(Date.now() - t0).toBeLessThan(400)
    await expect(page.locator(`#menu [data-slot="${next}"]`)).toHaveAttribute('data-lit', '')
    if (!upright) {
      // Plan item 536: the grease-pencil stroke follows the keys within 200 ms (scaleX 0 -> 1 over 170 ms).
      await page.waitForTimeout(200)
      const drawn = await page.locator(`#menu [data-slot="${next}"] .menu-label`).evaluate((e) => {
        const t = getComputedStyle(e, '::after').transform
        return t === 'none' ? 1 : new DOMMatrix(t).a
      })
      expect(drawn).toBeGreaterThan(0.97)
    }
  }
  if (upright) {
    type B = { left: number; top: number; right: number; bottom: number }
    const m = await page.evaluate(() => {
      const r = document.getElementById('menu')!.getBoundingClientRect()
      const scene = (window as unknown as { cathodeFront: { scene(): { faceBox(): B } | null } }).cathodeFront.scene()
      return { menu: { left: r.left, top: r.top, right: r.right, bottom: r.bottom }, face: scene!.faceBox() }
    })
    // Plan item 776: chest up, her shoulder may pass behind the menu; her face keeps clear of it
    const hits = m.menu.left < m.face.right && m.menu.right > m.face.left && m.menu.top < m.face.bottom && m.menu.bottom > m.face.top
    expect(hits, JSON.stringify(m)).toBe(false)
    expect(m.menu.left).toBeGreaterThanOrEqual(0)
    // Plan item 177: the plate hangs in from the screen's edge, and the lit row's neon mark sits on the plate.
    expect(m.menu.left).toBeGreaterThanOrEqual(4)
    // Plan item 552: upright too the menu is the Ledger's index cutting, its lit row marked by the grease stroke under
    // its label (item 536), not the old plate's neon mark: the lit label sits inside the cutting.
    const mark = await page.locator('#menu .menu-item.is-focus .menu-label').evaluate((e) => e.getBoundingClientRect().left)
    expect(mark).toBeGreaterThanOrEqual(m.menu.left + 2)
    await expect(page.locator('#menu[data-index-cutting]')).toHaveCount(1)
  }
})

// Plan item 82: the logotype holds at least 4.5:1 against the street behind it at P and D (the 95th-percentile
// brightest pixel behind its box, with the logotype hidden).
test('the logotype reads at 4.5:1 or more against the street behind it', async ({ page }) => {
  test.setTimeout(300_000)
  for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(vp)
    await page.goto('/nightshift/?shot')
    await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
    await page.goto('/nightshift/?front=title&shot&t=8&quality=phone')
    await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || (a.effect?.getComputedTiming().iterations ?? 1) === Infinity))
    const box = (await page.locator('.logo-svg').boundingBox())!
    const ink = await page.evaluate(() => getComputedStyle(document.querySelector('.logo-text')!).fill)
    await page.addStyleTag({ content: '.logo-svg { visibility: hidden !important; }' })
    const shot = (await page.screenshot({ clip: box })).toString('base64')
    const ratio = await page.evaluate(async ([png, fill]) => {
      const img = new Image()
      img.src = `data:image/png;base64,${png}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const x = c.getContext('2d')!
      x.drawImage(img, 0, 0)
      const d = x.getImageData(0, 0, c.width, c.height).data
      const lin = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
      const lum = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
      const ls: number[] = []
      for (let i = 0; i < d.length; i += 4) ls.push(lum(d[i]!, d[i + 1]!, d[i + 2]!))
      ls.sort((a, b) => a - b)
      const bg = ls[Math.floor(ls.length * 0.95)]!
      const [r, g, b] = fill.match(/\d+/g)!.map(Number)
      return (lum(r!, g!, b!) + 0.05) / (bg + 0.05)
    }, [shot, ink] as const)
    expect(ratio, `contrast at ${vp.width}`).toBeGreaterThanOrEqual(4.5)
  }
})

// Plan item 89: at D the List is five pinned mugshots, each 64 px tall or more, the next one marked.
test('at D the List is five mugshots', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'the desktop front menu')
  test.setTimeout(200_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?front=title&shot&t=8&quality=phone')
  await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
  const mugs = page.locator('#the-list-wall .mug')
  await expect(mugs).toHaveCount(5)
  for (const h of await page.locator('#the-list-wall .mug-photo').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) expect(h).toBeGreaterThanOrEqual(64)
  await expect(page.locator('#the-list-wall .mug.is-next')).toHaveCount(1)
  // The names list stays, for screen readers and phones.
  await expect(page.locator('#the-list li').first()).toBeAttached()
})

// Plan item 89: at D, New Case (with the focus on a fresh profile) slides in its case file beside the menu.
test('at D the focused New Case shows its dossier', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'the desktop front menu')
  test.setTimeout(200_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?front=title&shot&t=8&quality=phone')
  await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
  const dossier = page.locator('#dossier.is-open')
  await expect(dossier).toBeVisible()
  await expect(dossier.locator('.dossier-target')).toHaveText('Tomas Reed')
  const d = (await page.locator('#dossier').boundingBox())!
  // Clear of the menu's words and its hint line (their text, not their column-wide boxes), and inside the frame.
  const textRight = await page.evaluate(() => {
    let right = 0
    for (const e of document.querySelectorAll('#menu .menu-label, #menu-hint')) {
      const r = document.createRange()
      r.selectNodeContents(e)
      for (const b of r.getClientRects()) right = Math.max(right, b.right)
    }
    return right
  })
  expect(d.x).toBeGreaterThanOrEqual(textRight)
  expect(d.x + d.width).toBeLessThanOrEqual(1440)
  // Settings has no case file: the dossier slides away.
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('#dossier.is-open')).toHaveCount(0)
})

// Plan item 89: the loading line is gone once the title is up (a frozen frame held it under the menu).
// Plan item 833: at D the wordmark is whole (80 px or taller, fully inked) within a second of the title, and the
// Ledger hangs beside the menu's cutting as one board on the left (it floated mid-frame), under the subtitle.
test('at D the wordmark is inked within a second and the Ledger hangs beside the menu', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'the desktop title')
  test.setTimeout(200_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?rs=0.5')
  await page.waitForFunction(() => document.querySelector('#title-word.is-drawing'), null, { timeout: 150_000 })
  // inked from the first frame of the draw-in (the pen traces over it), not only once the animation has run
  expect(await page.evaluate(() => Number(getComputedStyle(document.querySelector('#title-word .logo-text')!).fillOpacity))).toBe(1)
  await page.waitForTimeout(1000)
  const ink = await page.evaluate(() => {
    const t = document.querySelector('#title-word .logo-text')!
    return { fill: Number(getComputedStyle(t).fillOpacity), h: document.querySelector('#title-word .logo-svg')!.getBoundingClientRect().height }
  })
  expect(ink.fill).toBe(1)
  expect(ink.h).toBeGreaterThanOrEqual(80)
  await expect(page.locator('#dossier.is-open')).toBeVisible()
  await page.waitForTimeout(500)
  const m = await page.evaluate(() => {
    const box = (s: string) => { const r = document.querySelector(s)!.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom } }
    return { menu: box('#menu'), col: box('.title-col'), paper: box('#dossier'), sub: box('#title-sub') }
  })
  const meets = (a: typeof m.menu, b: typeof m.menu) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  expect(meets(m.paper, m.col), JSON.stringify(m)).toBe(true)
  expect(m.paper.left - m.menu.right, JSON.stringify(m)).toBeLessThanOrEqual(40)
  expect(m.paper.top, JSON.stringify(m)).toBeGreaterThanOrEqual(m.sub.bottom)
})

test('the boot line leaves the title once it is built', async ({ page }) => {
  test.setTimeout(200_000)
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?front=title&shot&t=8&quality=phone')
  await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
  await expect(page.locator('#front-building')).toBeHidden()
})

// Plan item 89: at D every menu entry reads at 4.5:1 or more against the street behind it.
test('at D the menu entries read at 4.5:1 or more', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'the desktop front menu')
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?front=title&shot&t=8&quality=phone')
  await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
  for (const id of ['btn-begin', 'btn-cases', 'btn-settings', 'btn-credits']) {
    const item = page.locator(`#${id}`)
    const box = (await item.boundingBox())!
    const ink = await item.evaluate((e) => { const s = getComputedStyle(e); return { c: s.color, o: Number(s.opacity) } })
    await item.evaluate((e) => ((e as HTMLElement).style.visibility = 'hidden'))
    const shot = (await page.screenshot({ clip: box })).toString('base64')
    await item.evaluate((e) => ((e as HTMLElement).style.visibility = ''))
    const ratio = await page.evaluate(async ([png, c, o]) => {
      const img = new Image()
      img.src = `data:image/png;base64,${png}`
      await img.decode()
      const cv = document.createElement('canvas')
      cv.width = img.width
      cv.height = img.height
      const x = cv.getContext('2d')!
      x.drawImage(img, 0, 0)
      const d = x.getImageData(0, 0, cv.width, cv.height).data
      const lin = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
      const lum = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
      const ls: number[] = []
      for (let i = 0; i < d.length; i += 4) ls.push(lum(d[i]!, d[i + 1]!, d[i + 2]!))
      ls.sort((a, b) => a - b)
      const bg = ls[Math.floor(ls.length * 0.9)]!
      // A color-mix() computes to color(srgb r g b) with 0-1 channels (plan item 159's lit row).
      const [r, g, b] = c.match(/[\d.]+/g)!.map(Number).map((v: number) => (c.startsWith('color(') ? v * 255 : v))
      const text = lum(r!, g!, b!) * o + bg * (1 - o)
      return (Math.max(text, bg) + 0.05) / (Math.min(text, bg) + 0.05)
    }, [shot, ink.c, ink.o] as const)
    expect(ratio, `${id} ${JSON.stringify(ink)}`).toBeGreaterThanOrEqual(4.5)
  }
})

// Plan item 99: every List photo and the dossier's is a painted mugshot, not a flat fill (luminance spread over 12),
// the dossier photo 140 px wide or more at D and the List frames 56 px or more on an upright phone.
test('the List and the dossier are painted mugshots', async ({ page, hasTouch }) => {
  test.setTimeout(240_000)
  if (hasTouch) await page.setViewportSize({ width: 390, height: 844 })
  else await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?front=title&shot&t=8&quality=phone')
  await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
  // (plan item 943: shut, the phone's prints are small whole prints on the string; the full ones are the open drawer's)
  if (hasTouch && (await page.locator('#screen-title.is-poster:not(.is-drawer)').count())) {
    await page.locator('#drawer-pull').click()
    await expect(page.locator('#screen-title.is-drawer')).toHaveCount(1)
    await page.waitForTimeout(400)
  }
  const photos = page.locator(hasTouch ? '#the-list-wall .mug-photo' : '#the-list-wall .mug-photo, #dossier .dossier-photo')
  const n = await photos.count()
  expect(n).toBeGreaterThanOrEqual(5)
  for (let i = 0; i < n; i++) {
    const ph = photos.nth(i)
    // (plan item 765: the phone's List is a swipeable strip; a print past the edge is swiped into view first)
    await ph.scrollIntoViewIfNeeded()
    const box = (await ph.boundingBox())!
    if (hasTouch) expect(box.width).toBeGreaterThanOrEqual(56)
    const png = (await page.screenshot({ clip: box })).toString('base64')
    const sd = await page.evaluate(async (b64) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const x = c.getContext('2d')!
      x.drawImage(img, 0, 0)
      const d = x.getImageData(0, 0, c.width, c.height).data
      const ls: number[] = []
      for (let k = 0; k < d.length; k += 4) ls.push(0.2126 * d[k]! + 0.7152 * d[k + 1]! + 0.0722 * d[k + 2]!)
      const mean = ls.reduce((a, b) => a + b, 0) / ls.length
      return Math.sqrt(ls.reduce((a, b) => a + (b - mean) ** 2, 0) / ls.length)
    }, png)
    expect(sd, `photo ${i}`).toBeGreaterThan(12)
  }
  if (!hasTouch) expect((await page.locator('#dossier .dossier-photo').boundingBox())!.width).toBeGreaterThanOrEqual(140)
  // Plan item 321: the dossier's print is a booking photo under a hard flash: the shadow cheek is 40%+ darker (relative
  // luminance) than the lit one. The cheeks sit at (84, 110) and (117, 110) in the print's 200x240 box, under its 2.4
  // degree dutch turn and 1.07 scale about the centre.
  if (!hasTouch) {
    const ph = page.locator('#dossier .dossier-photo')
    await expect(ph.locator('svg[data-booking]')).toHaveCount(1)
    const box = (await ph.boundingBox())!
    const png = (await page.screenshot({ clip: box })).toString('base64')
    const [lit, dark] = await page.evaluate(async (b64) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const x = c.getContext('2d')!
      x.drawImage(img, 0, 0)
      const lin = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
      const a = (-2.4 * Math.PI) / 180
      return [84, 117].map((vx) => {
        const dx = (vx - 100) * 1.07
        const dy = (110 - 120) * 1.07
        const px = ((100 + dx * Math.cos(a) - dy * Math.sin(a)) / 200) * c.width
        const py = ((120 + dx * Math.sin(a) + dy * Math.cos(a)) / 240) * c.height
        const d = x.getImageData(Math.round(px) - 2, Math.round(py) - 2, 5, 5).data
        let s = 0
        for (let k = 0; k < d.length; k += 4) s += 0.2126 * lin(d[k]!) + 0.7152 * lin(d[k + 1]!) + 0.0722 * lin(d[k + 2]!)
        return s / 25
      })
    }, png)
    expect(1 - dark! / lit!, `lit ${lit} shadow ${dark}`).toBeGreaterThanOrEqual(0.4)
  }
})

// Plan item 99: the List's and the dossier's captions read at 4.5:1 or more against their print (shot with the
// caption hidden, the print's own paper behind it).
test('the mugshot captions read at 4.5:1 or more', async ({ page, hasTouch }) => {
  test.setTimeout(240_000)
  await page.setViewportSize(hasTouch ? { width: 390, height: 844 } : { width: 1440, height: 900 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?front=title&shot&t=8&quality=phone')
  await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
  // (plan item 907: a tall phone's List is in the poster's drawer)
  if (hasTouch) {
    await page.locator('#drawer-pull').click()
    await page.waitForTimeout(400)
  }
  // (plan item 876: a sealed print's name is a redaction bar, no words to read)
  const sel = hasTouch ? '#the-list-wall .mug:not(.is-sealed) .mug-name' : '#the-list-wall .mug:not(.is-sealed) .mug-name, #dossier :is(.dossier-kicker, .dossier-target, .dossier-place, .dossier-tag)'
  const caps = page.locator(sel)
  const n = await caps.count()
  // (a fresh save's phone List has one named print, the open case; the others are sealed)
  expect(n).toBeGreaterThanOrEqual(hasTouch ? 1 : 5)
  for (let i = 0; i < n; i++) {
    const cap = caps.nth(i)
    if (!(await cap.isVisible())) continue
    const box = (await cap.boundingBox())!
    const ink = await cap.evaluate((e) => getComputedStyle(e).color)
    const before = await cap.evaluate((e) => { const s = (e as HTMLElement).style.color; (e as HTMLElement).style.color = 'transparent'; return s })
    const png = (await page.screenshot({ clip: box })).toString('base64')
    await cap.evaluate((e, s) => ((e as HTMLElement).style.color = s), before)
    const ratio = await page.evaluate(async ([b64, c]) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const cv = document.createElement('canvas')
      cv.width = img.width
      cv.height = img.height
      const x = cv.getContext('2d')!
      x.drawImage(img, 0, 0)
      const d = x.getImageData(0, 0, cv.width, cv.height).data
      const lin = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
      const lum = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
      const ls: number[] = []
      for (let k = 0; k < d.length; k += 4) ls.push(lum(d[k]!, d[k + 1]!, d[k + 2]!))
      ls.sort((a, b) => a - b)
      const bg = ls[Math.floor(ls.length * 0.5)]!
      const [r, g, b] = c.match(/[\d.]+/g)!.map(Number)
      const t = lum(r!, g!, b!)
      return (Math.max(t, bg) + 0.05) / (Math.min(t, bg) + 0.05)
    }, [png, ink] as const)
    expect(ratio, `caption ${i}`).toBeGreaterThanOrEqual(4.5)
  }
})

// Plan item 107: the List's prints carry no words under 11 px (their slates and REDACTED bars were 4-5 px), and a
// withheld print fades only its photo, so 'Withheld' isn't dimmed with it.
// Plan item 412: five people told apart. The four withheld prints were near-identical blue silhouettes; each is
// now lit by its own district with its own prop, so every pair of the List's prints differs by over 10% per pixel.
test('the five List prints are told apart', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'one check at D is enough: the prints are the same SVGs on a phone')
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?front=title&shot&t=8&quality=phone')
  await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
  const photos = page.locator('#the-list-wall .mug-photo')
  expect(await photos.count()).toBe(5)
  const thumbs: number[][] = []
  for (let i = 0; i < 5; i++) {
    const png = (await page.screenshot({ clip: (await photos.nth(i).boundingBox())! })).toString('base64')
    thumbs.push(await page.evaluate(async (b64) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = 20
      c.height = 24
      const x = c.getContext('2d')!
      x.drawImage(img, 0, 0, 20, 24)
      return [...x.getImageData(0, 0, 20, 24).data].filter((_, k) => k % 4 !== 3)
    }, png))
  }
  for (let a = 0; a < 5; a++) {
    for (let b = a + 1; b < 5; b++) {
      const d = thumbs[a]!.reduce((s, v, k) => s + Math.abs(v - thumbs[b]![k]!), 0) / thumbs[a]!.length / 255
      expect(d, `prints ${a + 1} and ${b + 1}`).toBeGreaterThan(0.1)
    }
  }
})

test('the List prints have no unreadable words, and Withheld is not faded', async ({ page, hasTouch }) => {
  test.setTimeout(240_000)
  await page.setViewportSize(hasTouch ? { width: 390, height: 844 } : { width: 1440, height: 900 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?front=title&shot&t=8&quality=phone')
  await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
  const r = await page.evaluate(() => {
    const wall = document.getElementById('the-list-wall')!
    const tiny = [...wall.querySelectorAll('svg text')].filter((t) => t.getBoundingClientRect().height < 11).map((t) => t.textContent)
    const faded = [...wall.querySelectorAll<HTMLElement>('.mug')].filter((m) => parseFloat(getComputedStyle(m).opacity) < 1).length
    return { tiny, faded, sealed: wall.querySelectorAll('.mug.is-sealed').length }
  })
  expect(r.sealed).toBeGreaterThan(0)
  expect(r.tiny).toEqual([])
  expect(r.faded).toBe(0)
})

// Plan item 117: the face of every game is seen from the front. On the title the lens circles her left front, her
// face 120 px or more tall at D and 70 at P (66 since item 148's whole figure), and on an upright phone it meets no menu entry.
test("her face reads on the title, clear of the menu", async ({ page, hasTouch }) => {
  test.setTimeout(300_000)
  const vp = hasTouch ? { width: 390, height: 844 } : { width: 1440, height: 900 }
  await page.setViewportSize(vp)
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  for (const t of [8, 26]) {
    await page.goto(`/nightshift/?front=title&shot&t=${t}&quality=phone`)
    await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
    const m = await page.evaluate(() => {
      type B = { left: number; top: number; right: number; bottom: number }
      const scene = (window as unknown as { cathodeFront: { scene(): { faceBox(): B } | null } }).cathodeFront.scene()
      const rows = [...document.querySelectorAll('#menu button, #menu a')].map((e) => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom } }).filter((r) => r.right > r.left)
      return { face: scene!.faceBox(), rows }
    })
    // Plan item 148: 66 at P, where she now stands whole (umbrella to shoes) above The List (70 as a half figure).
    expect(m.face.bottom - m.face.top, `t=${t}`).toBeGreaterThanOrEqual(hasTouch ? 66 : 120)
    expect(m.face.top).toBeGreaterThanOrEqual(0)
    expect(m.face.right).toBeLessThanOrEqual(vp.width)
    for (const r of m.rows) expect(m.face.left < r.right && m.face.right > r.left && m.face.top < r.bottom && m.face.bottom > r.top, JSON.stringify({ face: m.face, r })).toBe(false)
    // Plan item 140: the title shows her smirk, lit by a warm face key (the face's mean luminance was 0.12 at P and
    // 0.16 at D under the flat pink wash; about 0.18 and 0.22 with it) with rose lips that read as a hue.
    await expect(page.locator('canvas[data-expression]').first()).toHaveAttribute('data-expression', 'smirk')
    if (t === 8) {
      // ?shot draws its held frame a moment after ready (the face canvas uploads on the first draw).
      await page.waitForTimeout(3000)
      const f = m.face
      // Plan item 473: the face's middle 60% (her skin), not the box's corners: those are the street behind her head,
      // and a steam plume there (since kept low at the grate) had been lifting this reading.
      const fw = f.right - f.left, fh = f.bottom - f.top
      const buf = await page.screenshot({ clip: { x: f.left + fw * 0.2, y: f.top + fh * 0.2, width: fw * 0.6, height: fh * 0.6 } })
      const px = await page.evaluate(async (b64) => {
        const img = new Image()
        img.src = 'data:image/png;base64,' + b64
        await img.decode()
        const c = document.createElement('canvas')
        c.width = img.width
        c.height = img.height
        const g = c.getContext('2d')!
        g.drawImage(img, 0, 0)
        const d = g.getImageData(0, 0, c.width, c.height).data
        let mean = 0
        let rose = 0
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i]! / 255, gr = d[i + 1]! / 255, b = d[i + 2]! / 255
          mean += 0.2126 * r + 0.7152 * gr + 0.0722 * b
          const mx = Math.max(r, gr, b), mn = Math.min(r, gr, b)
          if (mx - mn > 0.15 && r === mx && mx > 0.35) {
            const h = (((gr - b) / (mx - mn)) * 60 + 360) % 360
            if (h >= 330 || h <= 15) rose++
          }
        }
        return { mean: mean / (d.length / 4), rose }
      }, buf.toString('base64'))
      // Plan item 148: the noir poster's lit face, 0.25 or more at D.
      expect(px.mean, 'the warm key lights her face').toBeGreaterThanOrEqual(hasTouch ? 0.17 : 0.25)
      expect(px.rose, 'rose lips').toBeGreaterThanOrEqual(40)
    }
  }
})

// Plan item 147: the title's Cath is the hero model (a tailored, flared trench, gloved fingers on the umbrella and
// the cigarette, long hair that moves), and her silhouette stands 300 px or taller on the desktop title.
test('the title Cath is the hero model, 300 px or taller at D', async ({ page, hasTouch }) => {
  test.setTimeout(300_000)
  const vp = hasTouch ? { width: 390, height: 844 } : { width: 1440, height: 900 }
  await page.setViewportSize(vp)
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?front=title&shot&t=8&quality=phone')
  await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
  await expect(page.locator('canvas[data-cath-lod]').first()).toHaveAttribute('data-cath-lod', 'hero')
  const m = await page.evaluate(async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = (window as any).cathodeFront.scene().world
    const g = w.scene.getObjectByName('front-cath')
    const names = ['cath-fist-r', 'cath-hand-l'].filter((n) => !!g?.getObjectByName(n))
    const box = { top: Infinity, bottom: -Infinity }
    g.updateWorldMatrix(true, true)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    g.traverse((o: any) => {
      if (!o.isMesh || !o.geometry) return
      o.geometry.computeBoundingBox()
      const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)
      for (const y of [bb.min.y, bb.max.y]) {
        const v = bb.min.clone().setY(y)
        v.x = (bb.min.x + bb.max.x) / 2
        v.z = (bb.min.z + bb.max.z) / 2
        v.project(w.camera)
        const sy = ((1 - v.y) / 2) * innerHeight
        box.top = Math.min(box.top, sy)
        box.bottom = Math.max(box.bottom, sy)
      }
    })
    return { names, top: Math.max(0, box.top), bottom: Math.min(innerHeight, box.bottom) }
  })
  expect(m.names).toEqual(['cath-fist-r', 'cath-hand-l'])
  if (!hasTouch) expect(m.bottom - m.top, 'her silhouette on screen').toBeGreaterThanOrEqual(300)
})

// Plan item 187: her gaze follows the focused menu row, the target moving with the focus (well inside 300 ms).
test('Cath looks toward the focused menu row', async ({ page, hasTouch }) => {
  test.setTimeout(180_000)
  await open(page, hasTouch)
  // Under load the keys can land before the menu is live: wait for its lit row and the scene.
  await page.waitForFunction(() => !!document.querySelector('#menu[data-lit]') && !!(window as unknown as { cathodeFront?: { scene(): unknown } }).cathodeFront?.scene(), null, { timeout: 60_000 })
  // Timed in the page, from the key's event to the gaze's change: under load the round trip from the test runner
  // includes seconds of a main thread busy rendering under SwiftShader.
  await page.evaluate(() => {
    const w = window as unknown as { gz: { key: number; at: number } }
    w.gz = { key: 0, at: 0 }
    addEventListener('keydown', () => { w.gz.key = performance.now(); w.gz.at = 0 }, { capture: true })
    const c = document.querySelector<HTMLCanvasElement>('canvas[data-key-light]')!
    new MutationObserver(() => { if (!w.gz.at) w.gz.at = performance.now() }).observe(c, { attributeFilter: ['data-gaze'] })
  })
  const gazeAfter = async (key: string) => {
    await page.keyboard.press(key)
    await page.waitForFunction(() => (window as unknown as { gz: { at: number } }).gz.at > 0, null, { timeout: 10_000 }).catch(() => {})
    return page.evaluate(() => {
      const gz = (window as unknown as { gz: { key: number; at: number } }).gz
      const g = document.querySelector<HTMLCanvasElement>('canvas[data-key-light]')?.dataset.gaze ?? ''
      return { g: Number(g), ms: gz.at - gz.key, set: g !== '' && gz.at > 0 }
    })
  }
  const down = await gazeAfter('ArrowDown')
  const up = await gazeAfter('ArrowUp')
  expect(down.set && up.set).toBe(true)
  expect(down.g).toBeGreaterThan(up.g)
  expect(Math.max(down.ms, up.ms)).toBeLessThan(300)
})

// Plan item 187: left alone on the title, the lens pushes in toward her (90 px face at D, 70 upright), her face
// staying clear of the title and every menu row; any key eases it back.
test('left idle on the title, the lens pushes in to her face', async ({ page, hasTouch }) => {
  test.setTimeout(240_000)
  if (hasTouch) await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?quality=phone')
  type W = { cathodeFront?: { ready: boolean; scene(): { faceBox(): { left: number; top: number; right: number; bottom: number } } | null } }
  await page.waitForFunction(() => (window as unknown as W).cathodeFront?.ready === true && !!(window as unknown as W).cathodeFront!.scene(), null, { timeout: 150_000 })
  await page.waitForFunction(() => document.querySelector<HTMLCanvasElement>('canvas[data-idle-push]')?.dataset.idlePush === '1.00', null, { timeout: 60_000 })
  const m = await page.evaluate(() => {
    const box = (e: Element) => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom } }
    return {
      face: (window as unknown as W).cathodeFront!.scene()!.faceBox(),
      blocks: [...document.querySelectorAll('h1, #menu button, #menu a')].map(box).filter((r) => r.right > r.left),
    }
  })
  expect(m.face.bottom - m.face.top, JSON.stringify(m.face)).toBeGreaterThanOrEqual(hasTouch ? 70 : 90)
  const hits = (a: typeof m.face, b: typeof m.face) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
  for (const b of m.blocks) expect(hits(m.face, b), JSON.stringify({ face: m.face, b })).toBe(false)
  await page.mouse.move(10, 10)
  await page.keyboard.press('ArrowDown')
  await page.waitForFunction(() => Number(document.querySelector<HTMLCanvasElement>('canvas[data-idle-push]')?.dataset.idlePush) < 0.2, null, { timeout: 5_000 })
})

// Plan item 194: on a 16:9 desktop the List rose over Credits and the case file; its rumours were 12 px italic and
// its district stamps were screened pale onto grey prints. Now no two of menu, case file and List meet at 16:10 or
// 16:9, the rumours are 14 px or more, and each stamp is inked on a dark label.
test('the title column, case file and List never meet on a desktop', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'the desktop front')
  test.setTimeout(300_000)
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  for (const vp of [{ width: 1440, height: 900 }, { width: 1920, height: 1080 }, { width: 1366, height: 768 }]) {
    await page.setViewportSize(vp)
    await page.goto('/nightshift/?front=title&shot&t=8&quality=phone')
    await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
    await expect(page.locator('#dossier.is-open')).toBeVisible()
    const m = await page.evaluate(() => {
      const box = (s: string) => { const r = document.querySelector(s)!.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom } }
      const stamp = getComputedStyle(document.querySelector('.mug-stamp')!)
      return {
        menu: box('#menu'), dossier: box('#dossier'), wall: box('#the-list-wall'), head: box('.the-list-h'),
        rumour: Math.min(...[...document.querySelectorAll('#the-list-wall .rumour')].map((e) => parseFloat(getComputedStyle(e).fontSize))),
        blend: stamp.mixBlendMode, stampBg: stamp.backgroundColor,
      }
    })
    const meets = (a: typeof m.menu, b: typeof m.menu) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
    const at = `${vp.width}x${vp.height}`
    expect(m.menu.bottom, `${at} menu over the List's heading`).toBeLessThanOrEqual(m.head.top)
    expect(meets(m.dossier, m.wall), `${at} case file on the List ${JSON.stringify(m)}`).toBe(false)
    expect(meets(m.dossier, m.menu), `${at} case file on the menu`).toBe(false)
    expect(m.dossier.right, at).toBeLessThanOrEqual(vp.width)
    expect(m.rumour, at).toBeGreaterThanOrEqual(14)
    expect(m.blend, at).toBe('normal')
    expect(Number(/[\d.]+\)$/.exec(m.stampBg)?.[0].slice(0, -1) ?? 1), at).toBeGreaterThanOrEqual(0.8)
  }
})

// Plan item 205: her painted face reads at title distance: the canvas names the expression, and in the desktop face
// (85 px or taller) each eye's darkest tenth (liner, iris, pupil) is 3:1 or more darker than the cheek beside it.
test("her painted eyes hold 3:1 on her cheek at title distance", async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'the desktop title face is the check (the phone face is under 85 px)')
  test.setTimeout(300_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/nightshift/?shot')
  // The desktop's own quality: the phone tier renders the face at a lower scale.
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'high' })))
  await page.goto('/nightshift/?front=title&shot&t=1&quality=high')
  await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
  await expect(page.locator('canvas[data-cath-expr]').first()).toHaveAttribute('data-cath-expr', 'smirk')
  // ?shot draws its held frame a moment after ready (the face canvas uploads on the first draw).
  await page.waitForTimeout(3000)
  type P = { x: number; y: number }
  type B = { left: number; top: number; right: number; bottom: number }
  const pts = await page.evaluate(() => {
    const s = (window as unknown as { cathodeFront: { scene(): { facePoints(): { eyes: P[]; cheeks: P[] }; faceBox(): B } } }).cathodeFront.scene()
    return { ...s.facePoints(), box: s.faceBox() }
  })
  expect(pts.box.bottom - pts.box.top).toBeGreaterThanOrEqual(85)
  const buf = await page.screenshot()
  const m = await page.evaluate(async ({ b64, pts }) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width
    c.height = img.height
    const g = c.getContext('2d')!
    g.drawImage(img, 0, 0)
    const lin = (u: number) => (u /= 255) <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4
    const win = (pt: P, r: number) => {
      const d = g.getImageData(Math.round(pt.x - r), Math.round(pt.y - r), 2 * r + 1, 2 * r + 1).data
      const v: number[] = []
      for (let i = 0; i < d.length; i += 4) v.push(0.2126 * lin(d[i]!) + 0.7152 * lin(d[i + 1]!) + 0.0722 * lin(d[i + 2]!))
      v.sort((a, b) => a - b)
      return { p10: v[Math.floor(v.length * 0.1)]!, med: v[Math.floor(v.length / 2)]! }
    }
    return pts.eyes.map((e, i) => win(pts.cheeks[i]!, 3).med / win(e, 3).p10)
  }, { b64: buf.toString('base64'), pts })
  for (const r of m) expect(r, 'eye vs cheek contrast').toBeGreaterThanOrEqual(3)
})

// Plan item 275: the title turns her look every 10 s between the smirk and a determined set (by the scene's clock,
// so a held frame at t shows the one due then); the class pick keeps its class's face.
test('the title shows her two looks, the smirk and determined', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'one viewport is enough: the turn is the scene clock, not the layout')
  test.setTimeout(300_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  const seen: string[] = []
  for (const t of [8, 12]) {
    await page.goto(`/nightshift/?front=title&shot&t=${t}&quality=phone`)
    await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
    await page.waitForTimeout(500)
    seen.push((await page.locator('canvas[data-cath-expr]').first().getAttribute('data-cath-expr')) ?? '')
  }
  expect(seen).toEqual(['smirk', 'determined'])
})

// Plan item 216: an upright phone's title renders at the device's pixel ratio (capped at 2), so her face is sharp.
test('the upright phone title renders at the device pixel ratio, 780 px or more across at 390', async ({ ownBrowser: browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'site-phone', 'an upright phone')
  test.setTimeout(180_000)
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
  const page = await ctx.newPage()
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/')
  await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 120_000 })
  const w = await page.evaluate(() => Math.max(...[...document.querySelectorAll('canvas')].map((c) => c.width)))
  expect(w).toBeGreaterThanOrEqual(780)
  // Plan item 317: and the street draws at that full size, not 0.85 of it upscaled (her face and coat edges smeared).
  const scale = await page.evaluate(() => Math.max(...[...document.querySelectorAll('canvas')].map((c) => Number(c.dataset.worldScale ?? 0))))
  expect(scale).toBe(1)
  await ctx.close()
})

// Plan item 251: upright, through the title loop's later frames too, the menu plate covers under 5% of her body (the
// fit measures only her drawn kit), and on a short phone the case line under the menu stays clear of The List.
test('upright, the menu plate stays off her through the loop, and the case line off The List', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'the upright title')
  test.setTimeout(300_000)
  type B = { left: number; top: number; right: number; bottom: number }
  for (const vp of [{ width: 390, height: 844 }, { width: 375, height: 667 }]) {
    await page.setViewportSize(vp)
    await page.goto('/nightshift/?shot')
    await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
    for (const t of [30, 60]) {
      await page.goto(`/nightshift/?front=title&shot&t=${t}&quality=phone`)
      await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
      const m = await page.evaluate(() => {
        const box = (s: string) => { const r = document.querySelector(s)!.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom } }
        const scene = (window as unknown as { cathodeFront: { scene(): { figureBox(body?: boolean): B } | null } }).cathodeFront.scene()
        return { menu: box('#menu'), hint: box('#menu-hint'), list: box('.the-list'), body: scene!.figureBox(true), bust: (scene as unknown as { waistBox(): B }).waistBox() }
      })
      const s = JSON.stringify({ vp, t, m })
      if (vp.height > 720) {
        // Plan item 907: a tall phone's menu is a strip at the poster's foot: it stays off her head to waist
        expect(m.bust.bottom, s).toBeLessThanOrEqual(m.menu.top)
      } else {
        const w = Math.max(0, Math.min(m.menu.right, m.body.right) - Math.max(m.menu.left, m.body.left))
        const h = Math.max(0, Math.min(m.menu.bottom, m.body.bottom) - Math.max(m.menu.top, m.body.top))
        expect((w * h) / ((m.body.right - m.body.left) * (m.body.bottom - m.body.top)), s).toBeLessThan(0.05)
      }
      expect(m.hint.bottom, s).toBeLessThanOrEqual(m.list.top)
    }
  }
})

// Plan item 379: on an upright phone the open case is a pinned card in the hint's place (photo 64 px+, text 12 px+),
// clear of the menu and The List, and each of the List's prints carries its line (the name or 'Withheld').
test('upright, the open case is a pinned card and the List names each print', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'the upright phone')
  test.setTimeout(200_000)
  for (const size of [{ width: 390, height: 844 }, { width: 375, height: 667 }]) {
    await page.setViewportSize(size)
    await page.goto('/nightshift/?shot')
    await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
    await page.goto('/nightshift/?shot')
    // Plan item 652: the paper is folded to a tab under the menu; a tap opens it.
    await page.locator('#ledger-tab').click({ timeout: 120_000 })
    await expect(page.locator('#dossier.is-open')).toBeVisible({ timeout: 120_000 })
    const m = await page.evaluate(() => {
      const r = (s: string) => document.querySelector(s)!.getBoundingClientRect()
      const card = r('#dossier')
      const menu = [...document.querySelectorAll('#menu .menu-label')].map((e) => e.getBoundingClientRect())
      return {
        card: { top: card.top, bottom: card.bottom, left: card.left, right: card.right },
        menuBottom: Math.max(...menu.map((b) => b.bottom)),
        // Item 776: on a tall upright phone the open paper takes the polaroid List's band and the List steps aside
        // (`.is-reading`, hidden after its fade) while it is read, so the paper's floor is the List's foot there, else its top.
        listTop: document.querySelector('.front.is-reading') ? Math.min(innerHeight, r('.the-list').bottom) : r('.the-list').top,
        photo: r('.dossier-photo').height,
        text: [...document.querySelectorAll('#dossier .dossier-kicker, #dossier .dossier-target, #dossier .dossier-place, #dossier .dossier-tag')].map((e) => parseFloat(getComputedStyle(e).fontSize)),
        // Plan item 765: a sealed print carries Cath's teaser line in its name's place ('Withheld' four times told
        // nothing), so each print's line is its name where shown, else its rumour.
        names: [...document.querySelectorAll('#the-list-wall .mug')].map((m) => {
          const name = m.querySelector<HTMLElement>('.mug-name')!
          // (plan item 876: a sealed print's name row is a redaction bar, so its line is its rumour)
          const e = name.offsetHeight && !m.classList.contains('is-sealed') ? name : m.querySelector<HTMLElement>('.rumour')!
          return { t: e.textContent, size: parseFloat(getComputedStyle(e).fontSize), h: e.offsetHeight }
        }),
      }
    })
    const s = JSON.stringify({ size, m })
    expect(m.card.top, s).toBeGreaterThanOrEqual(m.menuBottom)
    expect(m.card.bottom, s).toBeLessThanOrEqual(m.listTop)
    expect(m.card.left >= 0 && m.card.right <= size.width, s).toBe(true)
    expect(m.photo, s).toBeGreaterThanOrEqual(64)
    for (const f of m.text) expect(f, s).toBeGreaterThanOrEqual(12)
    expect(m.names, s).toHaveLength(5)
    for (const n of m.names) {
      expect(n.t, s).toBeTruthy()
      expect(n.size, s).toBeGreaterThanOrEqual(12)
      expect(n.h, s).toBeGreaterThan(0)
    }
  }
})

// Plan item 629: the case loader as a staged briefing: Cath's photograph 280 px+ tall at D, the next name's still
// pinned, the survey sheet at D, the red string, and nothing overlapping at P, D and L.
test('the case loader pins the still, the sheet and her photograph with nothing overlapping', async ({ page }, info) => {
  // It walks P, D and L itself: one project is enough.
  test.skip(info.project.name !== 'site-desktop')
  test.setTimeout(240_000)
  await page.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  for (const [w, h] of [[1440, 900], [390, 844], [844, 390]] as const) {
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/nightshift/?front=loading-travel&shot')
    await expect(page.locator('#loading:not([hidden]) .ld-name')).toHaveText('Dr Octavia Vane', { timeout: 120_000 })
    await expect(page.locator('#loading .ld-still svg.mugshot-vane')).toHaveCount(1)
    if (w === 1440) {
      await expect(page.locator('#loading.has-map .ld-map svg')).toHaveCount(1, { timeout: 30_000 })
      // Plan item 638: the sheet's labels that stay read at 12 px or more (the areas, the objective, Cath)
      const sizes = await page.locator('#loading .ld-map .dmap-labels .dmap-t').evaluateAll((ts) =>
        ts.filter((t) => getComputedStyle(t).display !== 'none').map((t) => t.getBoundingClientRect().height),
      )
      expect(sizes.length).toBeGreaterThanOrEqual(2)
      for (const h of sizes) expect(h).toBeGreaterThanOrEqual(12)
    }
    const box = async (sel: string) => {
      const l = page.locator(`#loading ${sel}`)
      if (!(await l.count()) || !(await l.isVisible())) return null
      return (await l.boundingBox())!
    }
    const photo = (await box('.ld-photo'))!
    if (w === 1440) expect(photo.height, 'her photograph at D').toBeGreaterThanOrEqual(280)
    const parts = ['.ld-place', '.ld-name', '.ld-meter', '.ld-lore', '.ld-corner', '.ld-still', '.ld-obj', '.ld-map', '.ld-print']
    const boxes: Array<[string, { x: number; y: number; width: number; height: number }]> = []
    for (const s of parts) {
      const b = await box(s)
      if (!b) continue
      expect(b.x >= -2 && b.y >= -2 && b.x + b.width <= w + 2 && b.y + b.height <= h + 2, `${w} ${s} inside`).toBe(true)
      boxes.push([s, b])
    }
    const file = new Set(['.ld-place', '.ld-name', '.ld-meter', '.ld-lore'])
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const [sa, a] = boxes[i]!
        const [sb, b] = boxes[j]!
        if (file.has(sa) && file.has(sb)) continue
        const hit = a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1
        expect(hit, `${w}x${h}: ${sa} over ${sb}`).toBe(false)
      }
    // Plan item 690: a still frame shows the whole string; the load is the pencil route, drawn to the held share (62%).
    const off = await page.locator('#loading .ld-string-red').evaluate((e) => Number(getComputedStyle(e).strokeDashoffset.replace('px', '')))
    expect(off).toBeCloseTo(0, 2)
    if (w === 1440) {
      const left = await page.locator('#loading .ld-route').evaluate((e) => Number(getComputedStyle(e).strokeDashoffset.replace('px', '')))
      expect(left).toBeCloseTo(0.38, 2)
    }
  }
})

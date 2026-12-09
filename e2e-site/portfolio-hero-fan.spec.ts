import { test, expect } from '@playwright/test'

// Plan item 303: at D the hero is a fan of all four games, each frame 60%+ in view (not under a later frame or Cath)
// and labelled with its name.
test('the desktop hero shows all four games, each mostly in view and labelled', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1100, 'the desktop fan')
  await page.goto('/')
  await page.waitForTimeout(2500)
  const seen = await page.evaluate(() => {
    const cards = [...document.querySelectorAll<HTMLElement>('.hero-show .show-card')]
    const cath = document.querySelector('#hero-cath')!.getBoundingClientRect()
    const rects = cards.map((c) => c.getBoundingClientRect())
    const inside = (r: DOMRect, x: number, y: number) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
    return cards.map((c, i) => {
      const r = rects[i]!
      let shown = 0
      let all = 0
      for (let gx = 0.1; gx < 1; gx += 0.1) {
        for (let gy = 0.1; gy < 1; gy += 0.1) {
          const x = r.left + r.width * gx
          const y = r.top + r.height * gy
          all++
          if (!rects.slice(i + 1).some((o) => inside(o, x, y)) && !inside(cath, x, y)) shown++
        }
      }
      return { label: c.querySelector('.show-label')?.textContent ?? '', shown: shown / all, labelShown: getComputedStyle(c.querySelector('.show-label')!).display !== 'none' }
    })
  })
  expect(seen.map((s) => s.label)).toEqual(['Cathnivore', 'Runnel', 'NIGHT SHIFT', 'Hedgerow'])
  for (const s of seen) {
    expect(s.shown, s.label).toBeGreaterThanOrEqual(0.6)
    expect(s.labelShown).toBe(true)
  }
})

// Plan item 350 (desk) replaced by plan item 404: Cath stands full length, no desk: at D her boots on a lit floor
// pool with her contact shadow under her; no mask or fade on her figure; on a phone the next print peeks 30 px+.
test('Cath stands full length on a lit floor, not fading out; the phone strip shows the next print', async ({ page }) => {
  await page.goto('/')
  // (her entrance fades in; on a loaded CI runner it was still at 0.90 after 2.5 s, E2E red on 2526593f, so wait for it
  // to settle rather than a fixed time; a figure that stays faded still fails here)
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          let op = 1
          for (let e: HTMLElement | null = document.querySelector<HTMLElement>('#hero-cath'); e; e = e.parentElement) op *= Number(getComputedStyle(e).opacity)
          return op
        }),
      { timeout: 10_000 },
    )
    .toBe(1)
  const m = await page.evaluate(() => {
    const c = document.querySelector<HTMLElement>('#hero-cath')!
    const cs = getComputedStyle(c)
    const floor = getComputedStyle(c, '::after')
    const light = getComputedStyle(c, '::before')
    const r = c.getBoundingClientRect()
    let op = 1
    for (let e: HTMLElement | null = c; e; e = e.parentElement) op *= Number(getComputedStyle(e).opacity)
    const strip = document.querySelector('.show-strip')!.getBoundingClientRect()
    const cards = [...document.querySelectorAll('.show-strip .show-card')].map((e) => e.getBoundingClientRect())
    const boots = c.querySelector('.cath-ground')?.getBoundingClientRect()
    const floorTop = r.top + parseFloat(floor.top)
    return {
      mask: cs.maskImage,
      op,
      full: !!boots && boots.height > 0,
      floor: floor.display !== 'none' && floor.backgroundImage.includes('radial'),
      shadow: light.display !== 'none' && light.backgroundImage.includes('radial'),
      floorUnderBoots: !!boots && floorTop <= boots.bottom && floorTop + parseFloat(floor.height) >= boots.bottom,
      floorWide: parseFloat(floor.width) >= r.width,
      peek: Math.min(strip.right, cards[1]!.right) - cards[1]!.left,
      scroll: document.scrollingElement!.scrollWidth - innerWidth,
      bottom: r.bottom,
    }
  })
  expect(m.mask).toBe('none')
  expect(m.op).toBe(1)
  expect(m.full).toBe(true)
  expect(m.scroll).toBeLessThanOrEqual(0)
  if ((page.viewportSize()?.width ?? 0) >= 1100) {
    expect(m.floor).toBe(true)
    expect(m.shadow).toBe(true)
    expect(m.floorUnderBoots).toBe(true)
    expect(m.floorWide).toBe(true)
    expect(m.bottom).toBeLessThanOrEqual(900)
  }
  // Plan item 445: a phone (720 px or less) shows the four prints as a 2x2 mosaic instead, its first row wholly above
  // the fold; a tablet keeps the swiped strip with the next print peeking.
  const vw = page.viewportSize()?.width ?? 0
  if (vw < 1100 && vw > 720) expect(m.peek).toBeGreaterThanOrEqual(30)
  if (vw <= 720) {
    const vh = page.viewportSize()!.height
    const cards = await page.locator('.show-strip .show-card').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect))
    expect(cards.filter((r) => r.bottom <= vh).length, JSON.stringify(cards)).toBeGreaterThanOrEqual(2)
    for (const r of cards) expect(r.left >= -1 && r.right <= vw + 1, JSON.stringify(r)).toBe(true)
  }
})

// Plan item 831: each game's print hangs in its own game's material (wood and bunting, almanac paper, seed packet,
// noir window), its name in its own voice; no two frames alike.
test('each print has its own frame', async ({ page }) => {
  await page.goto('/')
  const frames = await page.locator('.show-card').evaluateAll((els) => els.map((e) => [(e as HTMLElement).dataset.frame, getComputedStyle(e).boxShadow, getComputedStyle(e.querySelector('.show-label')!).fontFamily + getComputedStyle(e.querySelector('.show-label')!).color]))
  expect(frames).toHaveLength(4)
  expect(new Set(frames.map((f) => f[0])).size).toBe(4)
  expect(frames.every((f) => f[0])).toBe(true)
  expect(new Set(frames.map((f) => f[1])).size).toBe(4)
  expect(new Set(frames.map((f) => f[2])).size).toBeGreaterThanOrEqual(3)
})

// Plan item 831: at D Cath hosts the wall, standing from the prints' top to just above the studio band: taller than
// item 778's 444 px wherever the hero has room (1.6x, 711 px, on a 1440 px tall window), the prints keeping their size
// where the margin lets her step out.
test('Cath stands as tall as the hero lets her host the wall', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1100, 'the desktop wall')
  for (const [w, h, tall, print] of [[1440, 900, 500, 250], [1920, 1080, 560, 280], [2560, 1440, 705, 280]] as const) {
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/')
    await page.waitForTimeout(2500)
    const m = await page.evaluate(() => {
      const r = (s: string) => document.querySelector(s)!.getBoundingClientRect()
      const band = document.querySelector('#studio:not([hidden])') ?? document.querySelector('.hero .stats')!
      return { cath: r('#hero-cath svg'), a: r('.show-a'), band: band.getBoundingClientRect().top, scroll: document.documentElement.scrollWidth - innerWidth }
    })
    const at = `${w}x${h} ${JSON.stringify(m)}`
    expect(m.cath.height, at).toBeGreaterThanOrEqual(tall)
    expect(m.cath.bottom, at).toBeLessThanOrEqual(m.band)
    expect(Math.abs(m.cath.top - m.a.top), at).toBeLessThanOrEqual(4)
    expect(m.a.width, at).toBeGreaterThanOrEqual(print)
    expect(m.cath.right, at).toBeLessThanOrEqual(w - 32)
    expect(m.scroll, at).toBeLessThanOrEqual(0)
  }
})

// Plan item 831: NIGHT SHIFT's noir print holds its own beside the three daylit boards (scripts/keyart.mjs grades it):
// its mean luminance is at least 70% of theirs.
test("NIGHT SHIFT's print is lit to stand beside the others", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1100, 'one viewport is enough')
  await page.goto('/')
  const means = await page.evaluate(async () => {
    const out: Record<string, number> = {}
    for (const g of ['cathnivore', 'runnel', 'hedgerow', 'nightshift']) {
      const img = new Image()
      img.src = `/work/games-${g}-640.webp`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.naturalWidth
      c.height = img.naturalHeight
      const x = c.getContext('2d')!
      x.drawImage(img, 0, 0)
      const d = x.getImageData(0, 0, c.width, c.height).data
      let sum = 0
      for (let i = 0; i < d.length; i += 4) sum += 0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!
      out[g] = sum / (d.length / 4)
    }
    return out
  })
  const others = (means.cathnivore! + means.runnel! + means.hedgerow!) / 3
  expect(means.nightshift!, JSON.stringify(means)).toBeGreaterThanOrEqual(others * 0.7)
})

// Plan item 836: NIGHT SHIFT's print is as sharp as the boards beside it: the Laplacian variance of its 960 px print's
// luma is at least 60% of the other three's median (it was 24%: a soft 3D frame under a canopy).
test("NIGHT SHIFT's print is sharp beside the others", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1100, 'one viewport is enough')
  await page.goto('/')
  const lap = await page.evaluate(async () => {
    const out: Record<string, number> = {}
    for (const g of ['cathnivore', 'runnel', 'hedgerow', 'nightshift']) {
      const img = new Image()
      img.src = `/work/games-${g}-960.webp`
      await img.decode()
      const c = document.createElement('canvas')
      const w = (c.width = img.naturalWidth)
      const h = (c.height = img.naturalHeight)
      const x = c.getContext('2d')!
      x.drawImage(img, 0, 0)
      const d = x.getImageData(0, 0, w, h).data
      const L = new Float32Array(w * h)
      for (let i = 0; i < w * h; i++) L[i] = 0.299 * d[i * 4]! + 0.587 * d[i * 4 + 1]! + 0.114 * d[i * 4 + 2]!
      let s = 0
      let s2 = 0
      let n = 0
      for (let y = 1; y < h - 1; y++) {
        for (let xx = 1; xx < w - 1; xx++) {
          const i = y * w + xx
          const v = 4 * L[i]! - L[i - 1]! - L[i + 1]! - L[i - w]! - L[i + w]!
          s += v
          s2 += v * v
          n++
        }
      }
      out[g] = s2 / n - (s / n) ** 2
    }
    return out
  })
  const others = [lap.cathnivore!, lap.runnel!, lap.hedgerow!].sort((a, b) => a - b)
  expect(lap.nightshift!, JSON.stringify(lap)).toBeGreaterThanOrEqual(others[1]! * 0.6)
})

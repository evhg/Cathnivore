import { expect, test } from '@playwright/test'

// Plan item 838: at the depot the TO GO board, the queue's count chip and the towers don't pile into one knot. On a
// phone (2D) the board docks beside its building, off the field (l34 P's lower board stood over the field's foot, on a
// tower, every frame of a round); under a mouth depot it reads on one line (l27 P's rose over the Radio Mast); the
// queue's chip keeps off the depot and its rep; every chip and badge lies inside the viewport.
// (D l27's mouth depot has no margin under it: its board stands centred on its roof over its own lane. The Radio
// Mast's box beside it, wider than its cell, already reaches over the depot itself, so boards meet towers isn't
// asserted there.)
const stars = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [String(i + 1), 3]))
const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
type Box = { x: number; y: number; w: number; h: number }

for (const level of [27, 34]) {
  test(`level ${level}, round 18: the depot's board, its queue's chip and the towers stay apart`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/hedgerow/?sandbox=1&2d')
    await page.evaluate(([s, t, l]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [l]: true }, seen: {}, tips: t })), [stars, tips, level] as const)
    await page.goto(`/hedgerow/?sandbox=1&2d&level=${level}`)
    await page.waitForFunction(() => !!(window as unknown as { hedgerow?: { game: () => unknown } }).hedgerow?.game(), null, { timeout: 90_000 })
    await page.addStyleTag({ content: '#intro { display: none !important; }' })
    await page.evaluate(() => {
      type G = { level: { path: number[][]; path2?: number[][]; rows: number; cols: number; towers: string[]; waves: unknown[] }; wave: number }
      const h = (window as unknown as { hedgerow: { game: () => G; place: (g: G, t: string, c: number, r: number) => { ok: boolean }; sendWave: (g: G, f: boolean) => void } }).hedgerow
      const g = h.game()
      const path = [...g.level.path, ...(g.level.path2 ?? [])]
      const near = (c: number, r: number) => Math.min(...path.map(([pc, pr]) => Math.abs(pc! - c) + Math.abs(pr! - r)))
      const spots: number[][] = []
      for (let r = 0; r < g.level.rows; r++) for (let c = 0; c < g.level.cols; c++) spots.push([near(c, r), c, r])
      spots.sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!)
      let n = 0
      for (const [, c, r] of spots) {
        if (n >= 12) break
        if (h.place(g, g.level.towers[n % g.level.towers.length]!, c!, r!).ok) n++
      }
      g.wave = Math.min(17, g.level.waves.length - 2)
      h.sendWave(g, true)
    })
    const phone = page.viewportSize()!.width < 600
    const ov = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)) > 2
    for (let i = 0; i < 4; i++) {
      await page.waitForTimeout(1500)
      const f = await page.evaluate(() => {
        const d = (window as unknown as { hedgerow: { field2d: () => { chips?: Box[]; badges?: Box[]; towers?: Box[] } } }).hedgerow.field2d()
        const cv = document.getElementById('canvas')!.getBoundingClientRect()
        const rel = (e: Element) => { const b = e.getBoundingClientRect(); return b.width ? { x: b.left - cv.left, y: b.top - cv.top, w: b.width, h: b.height } : null }
        const all = (q: string) => [...document.querySelectorAll(q)].map(rel).filter((b): b is Box => !!b)
        return { boards: all('.depot-board'), sheds: all('.depot > svg'), reps: all('.depot-rep'), chips: d.chips ?? [], badges: d.badges ?? [], towers: d.towers ?? [], dx: cv.left, dy: cv.top, vw: innerWidth, vh: innerHeight }
      })
      expect(f.boards.length).toBeGreaterThan(0)
      const mouthD = level === 27 && !phone
      if (!mouthD) for (const b of f.boards) expect(f.towers.filter((t) => ov(b, t)), `board ${JSON.stringify(b)} on a tower`).toEqual([])
      for (const c of f.chips) {
        expect([...f.sheds, ...f.reps, ...f.boards].filter((s) => ov(c, s)), `chip ${JSON.stringify(c)} on a depot`).toEqual([])
        for (const b of f.boards) expect(ov(c, b)).toBe(false)
      }
      for (const q of [...f.chips, ...f.badges]) {
        expect(q.x + f.dx).toBeGreaterThanOrEqual(0)
        expect(q.y + f.dy).toBeGreaterThanOrEqual(0)
        expect(q.x + q.w + f.dx).toBeLessThanOrEqual(f.vw)
        expect(q.y + q.h + f.dy).toBeLessThanOrEqual(f.vh)
      }
      // the boards lie wholly on screen
      for (const b of f.boards) expect(b.x + f.dx >= 0 && b.y + f.dy >= 0 && b.x + b.w + f.dx <= f.vw && b.y + b.h + f.dy <= f.vh).toBe(true)
    }
  })
}

// Plan item 916: Hollowell's counter is glossy corporate signage: a white plastic board with the brand's orange band,
// its count and 'to go' 4.5:1 or better on the board, mid-round, and no wider than the depot plus 20%.
// (a big D depot keeps item 336's LED strip built into its front: l34 at 1440x900; l27's stands boxed on its roof)
for (const level of [27, 34]) test(`level ${level}: the depot counter is a white sign with 4.5:1 text, no wider than its depot`, async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/hedgerow/?sandbox=1&2d')
  await page.evaluate(([s, t, l]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [l]: true }, seen: {}, tips: t })), [stars, tips, level] as const)
  await page.goto(`/hedgerow/?sandbox=1&2d&level=${level}`)
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: { game: () => unknown } }).hedgerow?.game(), null, { timeout: 90_000 })
  await page.addStyleTag({ content: '#intro { display: none !important; }' })
  await page.evaluate(() => {
    const h = (window as unknown as { hedgerow: { game: () => unknown; sendWave: (g: unknown) => void } }).hedgerow
    h.sendWave(h.game())
  })
  await page.locator('.depot .depot-board[data-going]').first().waitFor({ timeout: 20_000 })
  const m = await page.evaluate(() => {
    const rgb = (s: string) => (s.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
    const lum = ([r = 0, g = 0, b = 0]: number[]) => {
      const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
    }
    const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    return [...document.querySelectorAll<HTMLElement>('.depot[data-small]')].map((d) => {
      const board = d.querySelector<HTMLElement>('.depot-board')!
      // (the panel's darker foot, the gradient's end, is the worst case for dark text)
      const shade = lum(rgb(getComputedStyle(document.documentElement).getPropertyValue('--plastic-shade').trim().replace('#', '').match(/../g)!.map((h) => String(parseInt(h, 16))).join(',')))
      const count = lum(rgb(getComputedStyle(board.querySelector('b')!).color))
      const word = lum(rgb(getComputedStyle(board.querySelector('.depot-next')!).color))
      return { count: ratio(count, shade), word: ratio(word, shade), wide: board.getBoundingClientRect().width / d.getBoundingClientRect().width, band: getComputedStyle(board).borderTopStyle, tiny: d.hasAttribute('data-tiny') }
    })
  })
  test.skip(m.length === 0, 'no boxed board at this size (the LED strip in the front)')
  for (const d of m) {
    expect(d.count).toBeGreaterThanOrEqual(4.5)
    expect(d.word).toBeGreaterThanOrEqual(4.5)
    // (item 916 slice 2: a tiny mouth depot's board, P l27, stacks on its roof, inside its building's width too)
    expect(d.wide, d.tiny ? 'tiny depot' : 'depot').toBeLessThanOrEqual(1.2)
    expect(d.band).toBe('solid')
  }
})

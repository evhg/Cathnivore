import { expect, test, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'

// Plan item 824: the 3D farm is a patchwork (2+ crops, the act's own no more than 70% of the empty plots, DECISIONS
// 2026-12-03 19:30) and its floating callouts read: each live label's fill holds 3:1 or more against the pixels round
// its glyphs (the dark stroke over the field), measured on the rendered frame at P and D on levels 27 and 34.
type HG = {
  game(): { level: { path: number[][]; path2?: number[][]; rows: number; cols: number; towers: string[] } }
  place(g: unknown, kind: string, c: number, r: number): { ok: boolean }
  arm?(g: unknown): void
  sendWave(g: unknown, early: boolean): void
}

async function open(page: Page, level: number): Promise<void> {
  const stars = Object.fromEntries(Array.from({ length: level - 1 }, (_, i) => [String(i + 1), 3]))
  const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
  // A held frame: while `__hold` is set the page's animation frames queue, so a label's box and the pixels under it are
  // read from one frame (they rise and recount every frame; a box read a frame early took pale scenery for its fill).
  await page.addInitScript(() => {
    const w = window as unknown as { __hold: boolean; __release(): void }
    const raf = window.requestAnimationFrame.bind(window)
    const q: FrameRequestCallback[] = []
    w.__hold = false
    window.requestAnimationFrame = (cb) => (w.__hold ? (q.push(cb), 0) : raf(cb))
    w.__release = () => {
      w.__hold = false
      for (const cb of q.splice(0)) raf(cb)
    }
  })
  await page.goto('/hedgerow/?sandbox=1')
  await page.evaluate(([s, t, l]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [l]: true }, seen: {}, tips: t })), [stars, tips, level] as const)
  await page.goto(`/hedgerow/?sandbox=1&level=${level}`)
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 120_000 })
  await page.addStyleTag({ content: '#intro { display: none !important; }' })
}

const lum = (r: number, g: number, b: number) => {
  const f = (v: number) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}

/** The fill's contrast against the median of the pixels within 3 px of its glyphs (not fill themselves). */
async function contrastOf(page: Page, png: Buffer, fill: [number, number, number]): Promise<number | null> {
  return page.evaluate(
    async ([b64, fill]) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const x = c.getContext('2d')!
      x.drawImage(img, 0, 0)
      const { data, width, height } = x.getImageData(0, 0, c.width, c.height)
      const near = (i: number) => Math.abs(data[i]! - fill[0]!) + Math.abs(data[i + 1]! - fill[1]!) + Math.abs(data[i + 2]! - fill[2]!) < 40
      const isFill = new Uint8Array(width * height)
      for (let p = 0; p < width * height; p++) isFill[p] = near(p * 4) ? 1 : 0
      const ring: number[] = []
      const L = (i: number) => {
        const f = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
        return 0.2126 * f(data[i]!) + 0.7152 * f(data[i + 1]!) + 0.0722 * f(data[i + 2]!)
      }
      let fills = 0
      const R = Math.round(3 * devicePixelRatio)
      for (let y = 0; y < height; y++)
        for (let x0 = 0; x0 < width; x0++) {
          const p = y * width + x0
          if (isFill[p]) {
            fills++
            continue
          }
          let by = false
          for (let dy = -R; dy <= R && !by; dy++)
            for (let dx = -R; dx <= R && !by; dx++) {
              const yy = y + dy
              const xx = x0 + dx
              if (yy >= 0 && yy < height && xx >= 0 && xx < width && isFill[yy * width + xx]) by = true
            }
          if (by) ring.push(L(p * 4))
        }
      if (fills < 12 || ring.length < 12) return null
      ring.sort((a, b) => a - b)
      return ring[Math.floor(ring.length / 2)]!
    },
    [png.toString('base64'), fill] as const,
  ).then((bg) => (bg === null ? null : (lum(...fill) + 0.05) / (bg + 0.05)))
}

for (const level of [27, 34]) {
  test(`3D level ${level}: a patchwork of crops and callouts that read`, async ({ page }) => {
    test.setTimeout(300_000)
    // Plan item 884: the callouts it measures ('+N' over towers and wrecks) stand on the field only under reduced motion.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page, level)
    // The patchwork at the start, before any tower: 2+ crops, none over 70% of the empty plots.
    const kinds = page.locator('canvas[data-crop-kinds]').first()
    await expect(kinds).toHaveAttribute('data-crop-kinds', /:/, { timeout: 60_000 })
    const counts = (await kinds.getAttribute('data-crop-kinds'))!.split(' ').map((s) => Number(s.split(':')[1]))
    const total = counts.reduce((a, b) => a + b, 0)
    expect(counts.length, `crops on level ${level}`).toBeGreaterThanOrEqual(2)
    expect(counts[0]! / total, `the main crop's share on level ${level}`).toBeLessThanOrEqual(0.7)

    await page.evaluate(() => {
      const h = (window as unknown as { hedgerow: HG }).hedgerow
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
      h.arm?.(g)
      for (let i = 0; i < 4; i++) h.sendWave(g, true)
    })
    const seen: Array<{ text: string; ratio: number }> = []
    for (let i = 0; i < 40 && seen.length < 6; i++) {
      await page.waitForTimeout(1200)
      await page.evaluate(() => ((window as unknown as { __hold: boolean }).__hold = true))
      await page.waitForTimeout(150)
      const live = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.floater, .tower-marks')]
          .filter((e) => Number(getComputedStyle(e).opacity) >= 0.99)
          .map((e) => {
            const r = e.getBoundingClientRect()
            const m = getComputedStyle(e).color.match(/\d+/g)!.map(Number)
            return { text: e.textContent ?? '', x: r.left, y: r.top, w: r.width, h: r.height, fill: [m[0], m[1], m[2]] as [number, number, number] }
          })
          .filter((b) => b.w > 4 && b.x >= 0 && b.y >= 0 && b.x + b.w <= innerWidth && b.y + b.h <= innerHeight),
      )
      for (const b of live.filter((x) => !seen.some((s) => s.text === x.text)).slice(0, 2)) {
        const png = await page.screenshot({ clip: { x: b.x, y: b.y, width: b.w, height: b.h } })
        const ratio = await contrastOf(page, png, b.fill)
        if (process.env.DUMP && ratio !== null) writeFileSync(`${process.env.DUMP}/${test.info().project.name}-${b.text}-${ratio.toFixed(2)}.png`, await page.screenshot({ clip: { x: b.x - 30, y: b.y - 30, width: b.w + 60, height: b.h + 60 } }))
        if (ratio !== null) seen.push({ text: b.text, ratio })
      }
      await page.evaluate(() => (window as unknown as { __release(): void }).__release())
    }
    expect(seen.length, 'callouts measured').toBeGreaterThan(0)
    test.info().annotations.push({ type: 'contrast', description: seen.map((s) => `${s.text} ${s.ratio.toFixed(2)}`).join(', ') })
    for (const s of seen) expect(s.ratio, `'${s.text}' against the pixels round it`).toBeGreaterThanOrEqual(3)
  })
}

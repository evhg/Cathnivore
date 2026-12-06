import { test, expect } from '@playwright/test'

// Plan item 108: each /games/ poster carries Cath in that game's dress, pose and mood: four distinct poses,
// each covering 15% or less of its card's art, and NIGHT SHIFT's in noir (greyscale, a red rim). Plan item 203:
// NIGHT SHIFT's key art now shows Cath herself, so its sticker is drawn but not displayed (cover 0).
test("each game's poster has its own Cath, small beside the game's art", async ({ page }) => {
  await page.goto('/games/')
  await page.waitForFunction(() => document.documentElement.classList.contains('ready'))
  await page.waitForTimeout(1000)
  const cards = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.hero-game')].map((card) => {
      const cath = card.querySelector<HTMLElement>('.hero-game-cath')!
      const art = card.querySelector<HTMLElement>('.hero-game-art')!.getBoundingClientRect()
      const c = cath.getBoundingClientRect()
      const w = Math.max(0, Math.min(c.right, art.right) - Math.max(c.left, art.left))
      const h = Math.max(0, Math.min(c.bottom, art.bottom) - Math.max(c.top, art.top))
      return { pose: cath.dataset.pose, drawn: !!cath.querySelector('svg'), cover: (w * h) / (art.width * art.height), filter: getComputedStyle(cath).filter }
    }),
  )
  expect(cards).toHaveLength(4)
  expect(new Set(cards.map((c) => c.pose)).size).toBe(4)
  for (const c of cards) {
    expect(c.drawn).toBe(true)
    // (plan item 892: she hosts the card at 40-50% of its height, which takes her to a fifth of the art)
    expect(c.cover, c.pose).toBeLessThanOrEqual(0.2)
  }
  expect(cards[3]!.filter).toContain('grayscale(1)')
})

// Plan item 563: the card Caths read apart: an average hash (16x16 greyscale of each sticker, its own framing and
// stance, laid on one size) differs by more than 10 bits between every pair of the three painted cards. Plan item
// 892: over luma and two colour planes, by more than 20 bits.
test('the card Caths differ pairwise by perceptual hash', async ({ page }) => {
  await page.goto('/games/')
  await page.waitForFunction(() => document.documentElement.classList.contains('ready'))
  const hashes = await page.evaluate(async () => {
    const out: string[] = []
    for (const el of [...document.querySelectorAll<HTMLElement>('.hero-game-cath')].slice(0, 3)) {
      const svg = el.querySelector('svg')!
      const flip = getComputedStyle(svg).scale.startsWith('-1')
      const img = new Image()
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg))
      await img.decode()
      // the sticker as it sits on the card: its box's aspect, centred on a 16x16 field
      const r = el.getBoundingClientRect()
      const c = document.createElement('canvas')
      c.width = c.height = 16
      const x = c.getContext('2d')!
      x.fillStyle = '#fff'
      x.fillRect(0, 0, 16, 16)
      const k = 16 / Math.max(r.width, r.height)
      const w = r.width * k
      const h = r.height * k
      x.save()
      if (flip) {
        x.translate(16, 0)
        x.scale(-1, 1)
      }
      x.drawImage(img, (16 - w) / 2, 16 - h, w, h)
      x.restore()
      const d = x.getImageData(0, 0, 16, 16).data
      // (plan item 892: and two colour-opponent planes, warm-cool and red-green: at one height and half length the
      // three are told apart by their dress, a camel coat, a pink pinny and a green wax jacket, which luma can't see)
      const planes: number[][] = [[], [], []]
      for (let i = 0; i < d.length; i += 4) {
        planes[0]!.push(d[i]! * 0.3 + d[i + 1]! * 0.59 + d[i + 2]! * 0.11)
        planes[1]!.push(d[i]! - d[i + 2]!)
        planes[2]!.push(d[i]! - d[i + 1]!)
      }
      out.push(planes.map((g) => { const mean = g.reduce((a, b) => a + b, 0) / g.length; return g.map((v) => (v > mean ? '1' : '0')).join('') }).join(''))
    }
    return out
  })
  expect(hashes).toHaveLength(3)
  for (let i = 0; i < 3; i++)
    for (let j = i + 1; j < 3; j++) {
      let bits = 0
      for (let b = 0; b < hashes[i]!.length; b++) if (hashes[i]![b] !== hashes[j]![b]) bits++
      expect(bits, `cards ${i} and ${j}`).toBeGreaterThan(20)
    }
})

// Plan item 892: she hosts each card, not a sticker: 40-50% of the card's height on a desktop (the phone's 16:8.2 art
// holds 33% under its wordmark), clear of the card's text and Play, each in her own pose; a hover or focus reaction
// in 150-250 ms, none under reduced motion.
for (const reduced of [false, true])
  test(`card Caths host their cards${reduced ? ' (reduced motion)' : ''}`, async ({ page }) => {
    if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/games/')
    await page.waitForFunction(() => document.documentElement.classList.contains('ready'))
    await page.waitForTimeout(800)
    const phone = page.viewportSize()!.width < 600
    const m = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.hero-game')].slice(0, 3).map((card) => {
        const cath = card.querySelector<HTMLElement>('.hero-game-cath')!
        const c = cath.getBoundingClientRect()
        const k = card.getBoundingClientRect()
        const clear = [...card.querySelectorAll('.hero-game-text, .hero-game-play')].every((e) => {
          const r = e.getBoundingClientRect()
          return !r.width || c.right <= r.left || c.left >= r.right || c.bottom <= r.top || c.top >= r.bottom
        })
        const cs = getComputedStyle(cath)
        return { pose: cath.dataset.pose, share: c.height / k.height, clear, ms: Math.max(...cs.transitionDuration.split(',').map((d) => parseFloat(d) * (d.trim().endsWith('ms') ? 1 : 1000))) }
      }),
    )
    expect(new Set(m.map((c) => c.pose)).size).toBe(3)
    for (const c of m) {
      expect(c.share, `${c.pose} height share`).toBeGreaterThanOrEqual(phone ? 0.33 : 0.4)
      expect(c.share, `${c.pose} height share`).toBeLessThanOrEqual(0.5)
      expect(c.clear, `${c.pose} clear of the text and Play`).toBe(true)
      if (reduced) expect(c.ms).toBe(0)
      else {
        expect(c.ms).toBeGreaterThanOrEqual(150)
        expect(c.ms).toBeLessThanOrEqual(250)
      }
    }
    if (phone) return
    // the reaction: hovered, she rises; under reduced motion she stays
    const cath = page.locator('.hero-game-hedgerow .hero-game-cath')
    const y0 = (await cath.boundingBox())!.y
    await page.locator('.hero-game-hedgerow').hover()
    await page.waitForTimeout(400)
    const y1 = (await cath.boundingBox())!.y
    if (reduced) expect(Math.abs(y1 - y0)).toBeLessThan(0.5)
    else expect(y0 - y1).toBeGreaterThanOrEqual(4)
  })

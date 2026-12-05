import { expect, test, type Page } from '@playwright/test'

// Plan item 857: a vehicle shows the damage it takes. The same lorry, the sim held, drawn at full health and then at
// 20% (wear stage 2: scorched and smoking) must change the pixels in its own box, in 2D and in 3D, at P and D. It is
// spawned 10 cells down the lane: nearer the gate, the depot's parked display lorry stands over it in 3D.
type Box = { x: number; y: number; w: number; h: number }
type Clip = { x: number; y: number; width: number; height: number }
type HG = {
  game(): { enemies: Array<{ hp: number; maxHp?: number }> } | null
  spawn(kind: string, dist: number): void
  freeze(): void
  field2d(): { vehicles: Box[] } | null
  vehicleBoxes(): Box[]
}

async function open(page: Page, mode: '2d' | '3d') {
  const q = `sandbox=1${mode === '2d' ? '&2d' : ''}`
  await page.goto(`/hedgerow/?${q}`)
  await page.evaluate(() => {
    const stars = Object.fromEntries(Array.from({ length: 26 }, (_, i) => [String(i + 1), 3]))
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { 27: true }, seen: {}, tips: { all: true } }))
  })
  await page.goto(`/hedgerow/?${q}&level=27`)
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 90_000 })
  await page.addStyleTag({ content: '#intro { display: none !important; }' })
  await page.evaluate(() => {
    const h = (window as unknown as { hedgerow: HG }).hedgerow
    h.spawn('lorry', 10)
    h.freeze()
  })
}

/** The lorry's box as drawn, inside the viewport (not grown upward: the 2D health bar rides above it). */
async function box(page: Page, mode: '2d' | '3d'): Promise<Clip> {
  const read = () =>
    page.evaluate((m) => {
      const h = (window as unknown as { hedgerow: HG }).hedgerow
      const b = m === '2d' ? h.field2d()?.vehicles[0] : h.vehicleBoxes()[0]
      return b ?? null
    }, mode)
  await expect.poll(read, { timeout: 60_000 }).not.toBeNull()
  const b = (await read())!
  const canvas = (await page.locator('#canvas').boundingBox())!
  const vp = page.viewportSize()!
  const x = Math.max(0, canvas.x + b.x), y = Math.max(0, canvas.y + b.y)
  return { x, y, width: Math.min(vp.width - x, b.w), height: Math.min(vp.height - y, b.h) }
}

async function pixels(page: Page, clip: Clip): Promise<Buffer> {
  const png = await page.screenshot({ clip })
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width
    c.height = img.height
    const g = c.getContext('2d')!
    g.drawImage(img, 0, 0)
    return Array.from(g.getImageData(0, 0, c.width, c.height).data)
  }, png.toString('base64')).then((a) => Buffer.from(a))
}

for (const mode of ['2d', '3d'] as const) {
  test(`a lorry at 20% looks battered beside the same lorry at full health (${mode})`, async ({ page }) => {
    test.setTimeout(240_000)
    await open(page, mode)
    const wait = mode === '3d' ? 4000 : 800
    await page.waitForTimeout(wait)
    const clip = await box(page, mode)
    expect(clip.width * clip.height).toBeGreaterThan(100)
    const fresh = await pixels(page, clip)
    await page.evaluate(() => {
      const e = (window as unknown as { hedgerow: HG }).hedgerow.game()!.enemies[0]!
      e.maxHp = e.maxHp ?? e.hp
      e.hp = e.maxHp * 0.2
    })
    await page.waitForTimeout(wait)
    const worn = await pixels(page, clip)
    // The share of the box's pixels whose colour moved by more than 24 levels on some channel.
    let moved = 0
    for (let i = 0; i < fresh.length; i += 4)
      if (Math.max(Math.abs(fresh[i]! - worn[i]!), Math.abs(fresh[i + 1]! - worn[i + 1]!), Math.abs(fresh[i + 2]! - worn[i + 2]!)) > 24) moved++
    const share = moved / (fresh.length / 4)
    expect(share, `${(share * 100).toFixed(1)}% of the lorry's box changed`).toBeGreaterThan(0.08)
  })
}

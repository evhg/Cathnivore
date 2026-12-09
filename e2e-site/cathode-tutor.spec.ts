import { expect, test, type Page } from './own-gpu'

// Plan item 917: the first ten seconds as a staged noir tutorial. A fresh first street teaches Move, Look,
// Aim/Fire and Jump one case-file slip at a time; each clears once she does it; Cath speaks at the end; a save
// flag skips it next time. e2e drivers ask for it with ?tutor (it never runs under webdriver otherwise).

type Log = { step: string; how: string; at: number; clearedAt?: number }
type C = {
  stats: { frames: number }
  job?: unknown
  tutor?: { done: boolean; index: number; log: Log[] } | null
  input: { forced: Record<string, unknown> }
}

const ACTIONS: Record<string, Record<string, unknown>> = {
  move: { move: { x: 0, y: 1 } },
  look: { look: { yaw: 0.3, pitch: 0 } },
  aim: { aim: true },
  jump: { jump: true },
}

async function boot(page: Page, fresh: boolean): Promise<void> {
  await page.goto('/nightshift/')
  await page.evaluate((fresh) => {
    localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' }))
    if (fresh) localStorage.removeItem('cathode:tutor:v1')
  }, fresh)
  await page.goto('/nightshift/?play&class=ghost&tutor&rs=0.5')
  await page.waitForFunction(() => {
    const c = (window as unknown as { cathode?: C }).cathode
    return !!c?.job && c.stats.frames >= 2
  }, null, { timeout: 200_000 })
}

/** WCAG contrast of `ink` against the darkest 5% of what is behind `sel` (its own text hidden). */
async function textContrast(page: Page, sel: string): Promise<number> {
  const box = (await page.locator(sel).boundingBox())!
  const ink = await page.locator(sel).evaluate((e) => getComputedStyle(e).color)
  const style = await page.addStyleTag({ content: `${sel} { color: transparent !important; }` })
  const shot = await page.screenshot({ clip: box })
  await style.evaluate((s) => (s as HTMLElement).remove())
  return page.evaluate(
    async ({ b64, ink }) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b64
      await img.decode()
      const c = new OffscreenCanvas(img.width, img.height)
      const g = c.getContext('2d')!
      g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, img.width, img.height).data
      const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      const L = (r: number, gg: number, b: number) => 0.2126 * lin(r / 255) + 0.7152 * lin(gg / 255) + 0.0722 * lin(b / 255)
      const ys: number[] = []
      for (let i = 0; i < d.length; i += 4) ys.push(L(d[i]!, d[i + 1]!, d[i + 2]!))
      ys.sort((a, b) => a - b)
      const bg = ys[Math.floor(ys.length * 0.05)]!
      const m = ink.match(/[\d.]+/g)!.map(Number)
      const fg = L(m[0]!, m[1]!, m[2]!)
      return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05)
    },
    { b64: shot.toString('base64'), ink },
  )
}

/** The stick's ring against the street just outside it: median luminance on the ring vs a band 8-12 px out. */
async function stickRing(page: Page): Promise<number> {
  const box = (await page.locator('.stick').boundingBox())!
  const pad = 16
  const clip = { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad), width: box.width + pad * 2, height: box.height + pad * 2 }
  const shot = await page.screenshot({ clip })
  return page.evaluate(
    async ({ b64, cx, cy, r }) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b64
      await img.decode()
      const c = new OffscreenCanvas(img.width, img.height)
      const g = c.getContext('2d')!
      g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, img.width, img.height).data
      const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      const at = (x: number, y: number) => {
        const i = (Math.round(y) * img.width + Math.round(x)) * 4
        return 0.2126 * lin(d[i]! / 255) + 0.7152 * lin(d[i + 1]! / 255) + 0.0722 * lin(d[i + 2]! / 255)
      }
      const ring: number[] = [], out: number[] = []
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 48) {
        // Only the part of the circle inside the frame.
        const ox = cx + Math.cos(a) * (r + 10), oy = cy + Math.sin(a) * (r + 10)
        if (ox < 0 || oy < 0 || ox >= img.width || oy >= img.height) continue
        ring.push(at(cx + Math.cos(a) * (r - 1), cy + Math.sin(a) * (r - 1)))
        out.push(at(ox, oy))
      }
      const med = (v: number[]) => v.sort((p, q) => p - q)[Math.floor(v.length / 2)]!
      const fg = med(ring), bg = med(out)
      return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05)
    },
    { b64: shot.toString('base64'), cx: box.x - clip.x + box.width / 2, cy: box.y - clip.y + box.height / 2, r: box.width / 2 },
  )
}

test('the first street teaches the controls one slip at a time, then never again', async ({ page, hasTouch }) => {
  test.setTimeout(500_000)
  if (hasTouch) await page.setViewportSize({ width: 844, height: 390 })
  await boot(page, true)
  expect(await page.evaluate(() => !!(window as unknown as { cathode: C }).cathode.tutor)).toBe(true)

  const order: string[] = []
  for (const step of ['move', 'look', 'aim', 'jump']) {
    const slip = page.locator(`.tutor-slip.on[data-step="${step}"]:not(.did):not(.lapsed)`)
    await expect(slip).toBeVisible({ timeout: 30_000 })
    await page.waitForTimeout(250)
    // One prompt at a time: this slip, and no lesson line, look hint or flick tip beside it.
    const shown = await page.evaluate(() => {
      const vis = (e: Element | null) => !!e && getComputedStyle(e).opacity !== '0' && getComputedStyle(e).visibility !== 'hidden' && (e as HTMLElement).offsetParent !== null
      return {
        slips: [...document.querySelectorAll('.tutor-slip')].filter((e) => !e.classList.contains('did') && !e.classList.contains('lapsed')).length,
        others: ['.hud-teach.on', '.look-hint:not(.gone)', '.stick-tip:not(.gone)'].filter((s) => vis(document.querySelector(s))),
      }
    })
    expect(shown.slips, step).toBe(1)
    expect(shown.others, step).toEqual([])
    expect(await textContrast(page, `.tutor-slip[data-step="${step}"] .tutor-what`), step).toBeGreaterThanOrEqual(4.5)
    if (step === 'move') {
      await page.screenshot({ path: `e2e/screenshots/ns-tutor-${hasTouch ? 'P' : 'D'}.png` })
      if (hasTouch) expect(await stickRing(page)).toBeGreaterThanOrEqual(3)
    }
    // Do it (forced input lands on the next frame; keep offering it until the slip takes it).
    const n = order.length
    await page.waitForFunction(
      ({ a, n }) => {
        const c = (window as unknown as { cathode: C }).cathode
        if (c.tutor!.log.length > n) return true
        c.input.forced = a
        return false
      },
      { a: ACTIONS[step]!, n },
      { timeout: 60_000, polling: 400 },
    )
    const e = await page.evaluate((n) => (window as unknown as { cathode: C }).cathode.tutor!.log[n]!, n)
    expect(e.how, step).toBe('did')
    order.push(e.step)
    // The slip's check and slide finish inside 250 ms of the action.
    const slide = await page.evaluate((step) => {
      const s = document.querySelector(`.tutor-slip[data-step="${step}"]`)
      if (!s) return 0
      const cs = getComputedStyle(s)
      const ms = (v: string) => Math.max(...v.split(',').map((x) => parseFloat(x) * (x.trim().endsWith('ms') ? 1 : 1000)))
      return ms(cs.transitionDelay) + ms(cs.transitionDuration)
    }, step)
    expect(slide).toBeLessThanOrEqual(250)
    await expect(page.locator(`.tutor-slip[data-step="${step}"]`)).toHaveCount(0, { timeout: 5_000 })
  }
  expect(order).toEqual(['move', 'look', 'aim', 'jump'])
  const end = await page.evaluate(() => ({
    done: (window as unknown as { cathode: C }).cathode.tutor!.done,
    flag: localStorage.getItem('cathode:tutor:v1'),
  }))
  expect(end).toEqual({ done: true, flag: '1' })
  await expect(page.locator('.hud-sub')).toContainText(/remember/i, { timeout: 10_000 })
  await expect(page.locator(':root.hud-tutor')).toHaveCount(0, { timeout: 5_000 })

  // A returning player goes straight to the street.
  await page.goto('/nightshift/?play&class=ghost&tutor&rs=0.5')
  await page.waitForFunction(() => {
    const c = (window as unknown as { cathode?: C }).cathode
    return !!c?.job && c.stats.frames >= 2
  }, null, { timeout: 200_000 })
  expect(await page.evaluate(() => (window as unknown as { cathode: C }).cathode.tutor ?? null)).toBeNull()
  await expect(page.locator('.tutor-slip')).toHaveCount(0)
})

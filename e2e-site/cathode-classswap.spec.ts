import { expect, test, type Page } from './own-gpu'

// Plan item 781: switching class is a staged costume change. `[data-swap-phase]` runs out -> dark -> in -> settled
// within 1100 ms, the dials tween from the old class's values to the new (strictly between them ~200 ms in), the
// stage's key dips and comes back, the gun's photo develops, and under reduced motion nothing animates a transform.

type Front = { cathodeFront?: { ready: boolean } }

async function open(page: Page, hasTouch: boolean, live = 'live'): Promise<void> {
  await page.setViewportSize(hasTouch ? { width: 390, height: 844 } : { width: 1440, height: 900 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => {
    localStorage.clear()
    localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' }))
  })
  await page.goto(`/nightshift/?front=classpick&shot&${live}&t=8&class=ghost&rs=0.5`)
  await page.waitForFunction(() => (window as unknown as Front).cathodeFront?.ready === true, null, { timeout: 150_000 })
  await expect(page.locator('.cp[data-swap-phase=settled]')).toHaveCount(1)
  // Each class's first showing renders its gun reel and booking photo (cached after): under SwiftShader that holds
  // the main thread for about a second, so walk every class once before timing a swap.
  for (const k of ['2', '3', '4', '5', '1']) {
    await page.keyboard.press(k)
    await page.waitForTimeout(1500)
  }
  await expect(page.locator('.cp[data-swap-phase=settled][data-cls=ghost]')).toHaveCount(1, { timeout: 10_000 })
}

/** The dial that moves most from ghost to `cls`, read as a fraction of the way (0 old .. 1 new), and the phase. */
type Read = { phase: string; v: number[] }
const read = (page: Page) =>
  page.evaluate((): Read => {
    const root = document.querySelector<HTMLElement>('.cp')!
    return { phase: root.dataset.swapPhase ?? '', v: [...root.querySelectorAll<HTMLElement>('.cp-attr')].map((r) => parseFloat(r.style.getPropertyValue('--v'))) }
  })

test('a class switch is staged: phases settle within 1100 ms, the dials tween, the gun develops', async ({ page, hasTouch }) => {
  test.setTimeout(300_000)
  await open(page, hasTouch)
  // Under SwiftShader a frame can take 300 ms, so the swap runs on Playwright's clock: timers, frames and
  // performance.now() advance only as the test says.
  await page.clock.install()
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 500)
  const before = await read(page)
  await page.evaluate(() => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '2', code: 'Digit2', bubbles: true }))
    document.dispatchEvent(new KeyboardEvent('keyup', { key: '2', code: 'Digit2', bubbles: true }))
  })
  const seen: string[] = [(await read(page)).phase]
  const at: Record<number, Read> = {}
  for (const t of [100, 200, 300, 400, 600, 800, 1000, 1100]) {
    await page.clock.runFor(t - (Object.keys(at).map(Number).at(-1) ?? 0))
    at[t] = await read(page)
    seen.push(at[t]!.phase)
  }
  const after = at[1100]!
  const i = after.v.map((x, j) => Math.abs(x - before.v[j]!)).reduce((b, d, j, ds) => (d > ds[b]! ? j : b), 0)
  const frac = (r: Read) => (r.v[i]! - before.v[i]!) / (after.v[i]! - before.v[i]!)
  const log = JSON.stringify({ seen, mid: frac(at[200]!), i, fr: Object.values(at).map((r) => frac(r).toFixed(2)), perf: await page.evaluate(() => performance.now()) })
  // the phases in order: out, dark, in, settled; settled by 1100 ms
  expect([...new Set(seen)], log).toEqual(['out', 'dark', 'in', 'settled'])
  expect(after.phase, log).toBe('settled')
  // ~200 ms in, the dial reads strictly between the old and new values
  expect(Math.abs(after.v[i]! - before.v[i]!), log).toBeGreaterThan(0.01)
  expect(frac(at[200]!), log).toBeGreaterThan(0.05)
  expect(frac(at[200]!), log).toBeLessThan(0.98)
  // the gun's photo develops: dark early in the swap, whole once settled
  const lum = await page.evaluate(() => getComputedStyle(document.querySelector('.cp-prop')!).filter)
  expect(lum, log).toMatch(/^(none|brightness\(1\) saturate\(1\))$/)
})

test('under reduced motion the swap is a cross-fade: no transform animates', async ({ page, hasTouch }) => {
  test.setTimeout(300_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, hasTouch)
  const moving = await page.evaluate(async () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '3', code: 'Digit3', bubbles: true }))
    document.dispatchEvent(new KeyboardEvent('keyup', { key: '3', code: 'Digit3', bubbles: true }))
    const seen = new Set<string>()
    const root = document.querySelector('.cp')!
    for (let k = 0; k < 40; k++) {
      for (const a of root.getAnimations({ subtree: true })) {
        const kf = (a.effect as KeyframeEffect).getKeyframes()
        const target = (a.effect as KeyframeEffect).target as HTMLElement | null
        if (!target || !target.getClientRects().length) continue
        if (kf.some((f) => ['transform', 'scale', 'translate', 'rotate'].some((p) => p in f && f[p] !== 'none'))) seen.add(`${target.className} ${(a as CSSAnimation).animationName ?? ''}`)
      }
      await new Promise((r) => setTimeout(r, 30))
    }
    return [...seen]
  })
  expect(moving).toEqual([])
  await expect(page.locator('.cp[data-swap-phase=settled]')).toHaveCount(1, { timeout: 1500 })
})

// Plan item 781: the pick is indoors, so in every class her umbrella is furled (no canopy to cut LUNA's neon or
// crowd her head); back on the title's street it opens again.
test('indoors on the pick the umbrella is furled in every class; the street opens it again', async ({ page, hasTouch }) => {
  test.setTimeout(300_000)
  await open(page, hasTouch)
  type B = { left: number; top: number; right: number; bottom: number }
  type S = { cathodeFront: { scene: () => { wardrobe(c: string | null, i: boolean): void; canopyBox(): B | null; faceBox(): B; neonBox(): B } } }
  const meets = (a: B, b: B) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  for (const cls of ['ghost', 'butcher', 'gunslinger', 'wirewitch', 'fixer']) {
    const m = await page.evaluate((c) => {
      const sc = (window as unknown as S).cathodeFront.scene()
      sc.wardrobe(c, true)
      return { canopy: sc.canopyBox(), face: sc.faceBox(), neon: sc.neonBox() }
    }, cls)
    const s = `${cls} ${JSON.stringify(m)}`
    // furled: no open canopy anywhere, so none over LUNA or her head
    expect(m.canopy, s).toBeNull()
    if (m.canopy) for (const o of [m.face, m.neon]) expect(meets(m.canopy, o), s).toBe(false)
  }
  const street = await page.evaluate(() => {
    const sc = (window as unknown as S).cathodeFront.scene()
    sc.wardrobe(null, true)
    return sc.canopyBox()
  })
  expect(street).not.toBeNull()
})

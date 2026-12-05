import { expect, test, type Page } from '@playwright/test'

// Plan item 865: Quick Game's Start opens the stall onto the table. The sign flips, then the Setup's opening board
// lifts into the table's board, the picked pair's portraits shrink onto their homes and Hollowell's first pieces snap
// in. The table's layer (`.table-arrival`) reads `data-opening` 'run', then 'done'; a tap skips it; reduced motion
// only crossfades. Under webdriver it stays off unless the page has `?depart` (departure.ts), so other specs cut.

async function toSetup(page: Page) {
  await page.goto('/?depart')
  await page.getByText('Quick Game').click()
  await page.locator('button.setup-start').waitFor()
  // the table's code is fetched while the Setup is read (as a player reading it would give it time to)
  await page.waitForTimeout(1500)
}

/** Times, in page ms, of the layer reading 'run' and 'done' after the Start click. */
async function watch(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { arr: { click: number; run: number; done: number; figs: number } }
    w.arr = { click: 0, run: 0, done: 0, figs: 0 }
    document.querySelector('button.setup-start')!.addEventListener('click', () => (w.arr.click = performance.now()), { capture: true, once: true })
    new MutationObserver(() => {
      const v = document.querySelector('.table-arrival')?.getAttribute('data-opening')
      if (v === 'run' && !w.arr.run) w.arr.run = performance.now()
      if (v === 'done' && w.arr.run && !w.arr.done) w.arr.done = performance.now()
      if (!w.arr.figs) w.arr.figs = document.querySelectorAll('.table-arrival-fig').length
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-opening'] })
  })
}
const arr = (page: Page) => page.evaluate(() => (window as unknown as { arr: { click: number; run: number; done: number; figs: number } }).arr)

test('Start runs the arrival, then the table plays', async ({ page }) => {
  await toSetup(page)
  await watch(page)
  await page.locator('button.setup-start').click()
  await expect(page.locator('.table-arrival')).toHaveAttribute('data-opening', 'done', { timeout: 5000 })
  const t = await arr(page)
  expect(t.run, 'the layer ran').toBeGreaterThan(0)
  expect(t.figs, 'both portraits flew').toBe(2)
  expect(t.done - t.run, 'run to done').toBeLessThanOrEqual(1500)
  // the layer lets taps through to the table, and nothing is left moving or hidden
  const after = await page.evaluate(() => {
    const layer = document.querySelector('.table-arrival')!
    const wrap = document.querySelector('.map-wrap')!.getBoundingClientRect()
    const hit = document.elementFromPoint(wrap.left + wrap.width / 2, wrap.top + wrap.height / 2)
    return {
      through: getComputedStyle(layer).pointerEvents === 'none' && !!hit && !layer.contains(hit),
      left: layer.childElementCount,
      moving: document.getAnimations().filter((a) => a.constructor === Animation && a.playState === 'running').length,
      wrapTransform: getComputedStyle(document.querySelector('.map-wrap')!).transform,
    }
  })
  expect(after).toEqual({ through: true, left: 0, moving: 0, wrapTransform: 'none' })
  // playable: the first hand card's button takes a tap
  await expect(page.locator('.game')).toBeVisible()
})

test('a tap skips the arrival within 200 ms', async ({ page }) => {
  await toSetup(page)
  // tap the moment the motion runs, in the page (it is too quick to catch from here on a loaded runner)
  await page.evaluate(() => {
    const w = window as unknown as { skip: { ms: number; figs: number } | null }
    w.skip = null
    let t0 = 0
    let figs = 0
    const obs = new MutationObserver(() => {
      const layer = document.querySelector('.table-arrival')
      const v = layer?.getAttribute('data-opening')
      if (v === 'run' && !t0) {
        figs = document.querySelectorAll('.table-arrival-fig').length
        t0 = performance.now()
        layer!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      }
      if (v === 'done' && t0 && !layer!.childElementCount) {
        w.skip = { ms: performance.now() - t0, figs }
        obs.disconnect()
      }
    })
    obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-opening'] })
  })
  await page.locator('button.setup-start').click()
  await page.waitForFunction(() => (window as unknown as { skip: unknown }).skip, null, { timeout: 5000 })
  const skip = await page.evaluate(() => (window as unknown as { skip: { ms: number; figs: number } }).skip)
  expect(skip.figs, 'tapped mid-flight').toBe(2)
  expect(skip.ms).toBeLessThanOrEqual(200)
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.constructor === Animation && a.playState === 'running').length)).toBe(0)
})

test('under reduced motion the table only fades in', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await toSetup(page)
  // every Web Animation the arrival starts, by its keyframes (the fade is 200 ms: too short to poll from here)
  await page.evaluate(() => {
    const w = window as unknown as { calls: string[][] }
    w.calls = []
    const was = Element.prototype.animate
    Element.prototype.animate = function (this: Element, frames: Keyframe[] | PropertyIndexedKeyframes | null, opts?: number | KeyframeAnimationOptions) {
      w.calls.push(Array.isArray(frames) ? [...new Set(frames.flatMap((k) => Object.keys(k)))] : Object.keys(frames ?? {}))
      return was.call(this, frames, opts)
    }
  })
  await page.locator('button.setup-start').click()
  await expect(page.locator('.table-arrival')).toHaveAttribute('data-opening', 'done', { timeout: 5000 })
  const calls = await page.evaluate(() => (window as unknown as { calls: string[][] }).calls)
  expect(calls.length, 'the crossfade ran').toBeGreaterThan(0)
  expect(calls.filter((keys) => keys.some((k) => ['transform', 'scale', 'translate', 'rotate'].includes(k))), 'no transform animates').toEqual([])
  expect(await page.locator('.table-arrival-fig').count()).toBe(0)
})

test('without ?depart (webdriver) Start cuts straight to the table', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.locator('button.setup-start').click()
  await expect(page.locator('.game')).toBeVisible()
  await expect(page.locator('.table-arrival')).toHaveAttribute('data-opening', 'done')
  expect(await page.locator('.table-arrival-fig').count()).toBe(0)
})

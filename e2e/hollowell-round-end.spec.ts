import { test, expect, type Page } from '@playwright/test'
import { clickSettled } from './setupSeed'

// Plan item 966: Hollowell's round end is staged at the table, one beat per memo move (Squeeze, Expand, Scout) in
// order, each 500-900 ms and the whole turn 4 s or less; the Trust jar and Land deeds change only on the Squeeze's
// beat; a tap skips to the end state within 150 ms; the round's bunting waits for the turn to end.

// Plays on until the next round end's playback shows: answers a hand-over ("I'm ready") and a Squeeze's production
// choice, else grafts. With `record`, starts sampling just before the round's last action.
async function playToRoundEnd(page: Page, record?: () => Promise<void>) {
  const playback = page.locator('.enemy-turn-playback')
  const ready = page.getByRole('button', { name: "I'm ready" })
  const choose = page.getByRole('button', { name: 'Choose Produce' })
  const graft = page.getByRole('button', { name: /^Graft:/ })
  for (let i = 0; i < 30; i++) {
    await playback.or(ready).or(choose).or(graft).first().waitFor()
    if (await playback.isVisible()) return
    if (await ready.isVisible()) await ready.click()
    else if (await choose.isVisible()) await choose.click()
    else {
      if (record) await record()
      await clickSettled(graft)
      // Let a hand-over or the playback mount before looking again.
      await page.waitForTimeout(250)
    }
  }
  throw new Error('no round end')
}

async function start(page: Page) {
  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.getByLabel('Hot-seat (two humans)').check()
  await page.getByRole('button', { name: 'Start' }).click()
}

// Samples every frame: the beat playing, and the counters' aria labels.
async function record(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { beats: { t: number; beat: string; index: number; trust: string; land: string; banner: boolean }[]; recording?: boolean }
    if (w.recording) return
    w.recording = true
    w.beats = []
    const t0 = performance.now()
    const tick = () => {
      const pb = document.querySelector('.enemy-turn-playback')
      w.beats.push({
        t: performance.now() - t0,
        beat: pb?.getAttribute('data-beat') ?? 'none',
        index: Number(pb?.getAttribute('data-beat-index') ?? -1),
        trust: document.querySelector('[data-meter="trust"]')?.getAttribute('aria-label') ?? '',
        land: document.querySelector('[data-meter="land"]')?.getAttribute('aria-label') ?? '',
        banner: [...document.querySelectorAll('.round-banner:not(.rift-banner)')].some((b) => Number(getComputedStyle(b).opacity) > 0.05),
      })
      if (w.beats.length < 6000) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
}

test('the round end plays one beat per memo move, in order, in 4 s, counters on their own beat', async ({ page }, testInfo) => {
  test.skip(!['phone', 'desktop-chromium'].includes(testInfo.project.name), 'P and D')
  test.setTimeout(120_000)
  await start(page)
  // Round 1's end has no Squeeze yet (the conveyor fills Scout, then Expand, then Squeeze): skip it.
  await playToRoundEnd(page)
  await page.locator('.enemy-turn-playback').click()
  await expect(page.locator('.enemy-turn-playback')).toHaveCount(0)
  await playToRoundEnd(page, () => record(page))
  await expect(page.locator('.enemy-turn-playback')).toHaveCount(0, { timeout: 10_000 })
  await page.waitForTimeout(300)
  const samples = await page.evaluate(() => (window as unknown as { beats: { t: number; beat: string; index: number; trust: string; land: string; banner: boolean }[] }).beats)
  const playing = samples.filter((s) => s.beat !== 'none')
  // Each beat's span: its first and last frame.
  const spans: { beat: string; from: number; to: number }[] = []
  for (const s of playing) {
    const last = spans[spans.length - 1]
    if (last && last.beat === `${s.index}:${s.beat}`) last.to = s.t
    else spans.push({ beat: `${s.index}:${s.beat}`, from: s.t, to: s.t })
  }
  const kinds = spans.map((s) => s.beat.split(':')[1])
  // The memo's moves play in its order (Squeeze, Expand, Scout), each once, and Cath answers last.
  const moves: string[] = kinds.filter((k) => k === 'squeeze' || k === 'expand' || k === 'scout')
  expect(moves[0]).toBe('squeeze')
  expect(new Set(moves).size).toBe(moves.length)
  expect(moves.filter((k) => k !== 'squeeze')).toEqual((['expand', 'scout'] as string[]).filter((k) => moves.includes(k)))
  expect(kinds.at(-1)).toBe('reply')
  // Each beat (the last one ends with the strip) runs 500-900 ms; the whole turn 4 s or less.
  for (const s of spans.slice(0, -1)) expect(s.to - s.from, s.beat).toBeLessThanOrEqual(950)
  for (const [i, s] of spans.slice(0, -1).entries()) expect(spans[i + 1]!.from - s.from, s.beat).toBeGreaterThanOrEqual(450)
  expect(spans.at(-1)!.to - spans[0]!.from).toBeLessThanOrEqual(4_100)
  // The counters change only on the Squeeze's beat (or not at all), never before the turn reaches it.
  const squeezeAt = spans.find((s) => s.beat.endsWith(':squeeze'))!.from
  const before = samples.find((s) => s.beat !== 'none')!
  for (const s of samples.filter((x) => x.beat !== 'none' && x.t < squeezeAt)) {
    expect(s.trust).toBe(before.trust)
    expect(s.land).toBe(before.land)
  }
  const squeezeEnd = spans.find((s) => s.beat.endsWith(':squeeze'))!.to
  const settled = samples.filter((x) => x.beat !== 'none' && x.t > squeezeEnd + 20)
  for (const s of settled) expect([s.trust, s.land]).toEqual([settled[0]!.trust, settled[0]!.land])
  // The new round's bunting waits for the turn.
  expect(playing.some((s) => s.banner)).toBe(false)
  expect(samples.some((s) => s.beat === 'none' && s.banner)).toBe(true)
})

test('a tap skips the round end to its end state within 150 ms', async ({ page }, testInfo) => {
  test.skip(!['phone', 'desktop-chromium'].includes(testInfo.project.name), 'P and D')
  await start(page)
  await playToRoundEnd(page)
  const strip = page.locator('.enemy-turn-playback')
  await expect(strip).toBeVisible()
  // Mid-turn, once the round's own changes have rendered: the tap lands on a playing beat.
  // (each beat's start re-renders the table for its flights, so the tap comes 300 ms into the beat).
  await expect(strip).toHaveAttribute('data-beat-index', '1')
  await page.waitForTimeout(300)
  // Timed from the tap to the strip leaving the page (the table's own re-render follows after that frame paints).
  const ms = await page.evaluate(
    () =>
      new Promise<number>((done) => {
        const el = document.querySelector('.enemy-turn-playback') as HTMLElement
        const t0 = performance.now()
        new MutationObserver((_, o) => {
          if (!document.contains(el)) {
            o.disconnect()
            done(performance.now() - t0)
          }
        }).observe(document.body, { childList: true, subtree: true })
        el.click()
      }),
  )
  expect(ms).toBeLessThanOrEqual(150)
  await expect(page.getByRole('button', { name: /^Graft:/ })).toBeEnabled()
})

test('each done memo line is stamped DONE on the desk', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'D: the phone folds the ledger into pips')
  await start(page)
  await playToRoundEnd(page)
  await expect(page.locator('.boardroom-ledger li.done .ledger-stamp').first()).toBeVisible({ timeout: 3_000 })
  const n = await page.locator('.boardroom-ledger li').count()
  await expect(page.locator('.boardroom-ledger li.done .ledger-stamp')).toHaveCount(n, { timeout: 5_000 })
  await expect(page.locator('.boardroom-ledger li.now .ledger-stamp')).toHaveCount(0)
})

test('on a phone each beat pans the board in on its hex, 200 px wide or more, and eases back after', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'P: the desk keeps the whole board')
  await start(page)
  await playToRoundEnd(page)
  const svg = page.locator('.game svg.map')
  // Round 1's memo always places pieces (an Expand or a Scout): some beat focuses a region.
  await expect(svg).toHaveAttribute('data-beat-zoom', /\w/, { timeout: 4_000 })
  // Measured once the 320 ms pan has settled, still inside the 750 ms beat.
  await page.waitForTimeout(400)
  const m = await page.evaluate(() => {
    const map = document.querySelector('.game svg.map')!
    const ids = (map.getAttribute('data-beat-zoom') ?? '').split(',')
    const box = map.getBoundingClientRect()
    const wrap = map.closest('.map-wrap')!.getBoundingClientRect()
    const hexes = ids.map((id) => map.querySelector(`.region-hex[data-region="${id}"] polygon`)!.getBoundingClientRect())
    // the hex in view: the one whose centre is inside the board's frame
    const shown = hexes.filter((r) => r.left + r.width / 2 > wrap.left && r.left + r.width / 2 < wrap.right && r.top + r.height / 2 > wrap.top && r.top + r.height / 2 < wrap.bottom)
    return { widths: shown.map((r) => r.width), scaled: box.width > wrap.width }
  })
  expect(m.scaled).toBe(true)
  expect(m.widths.length).toBeGreaterThan(0)
  for (const w of m.widths) expect(w).toBeGreaterThanOrEqual(200)
  await page.locator('.enemy-turn-playback').click()
  await expect(svg).not.toHaveAttribute('data-beat-zoom', /./)
  await expect.poll(() => svg.evaluate((el) => getComputedStyle(el).scale)).toMatch(/^(none|1)$/)
})

test('on a phone Pell steps forward from the corner for the round end, 88x140 or more, and back after it', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'P: the half-length Pell on the clipboard')
  await start(page)
  const bust = page.locator('.papers-placard-bust')
  const size = () => bust.evaluate((el) => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height } })
  const before = await size()
  expect(before.h).toBeLessThan(100)
  await playToRoundEnd(page)
  await expect(bust).toHaveAttribute('data-forward')
  await expect.poll(async () => (await size()).h).toBeGreaterThanOrEqual(140)
  expect((await size()).w).toBeGreaterThanOrEqual(88)
  await page.locator('.enemy-turn-playback').click()
  await expect(bust).not.toHaveAttribute('data-forward')
  await expect.poll(async () => (await size()).h).toBeLessThan(100)
})

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })
  test('the phone board stays still through the beats', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'phone', 'P')
    await start(page)
    await playToRoundEnd(page)
    await expect(page.locator('.game svg.map')).toHaveAttribute('data-beat-zoom', /\w/, { timeout: 4_000 })
    expect(await page.locator('.game svg.map').evaluate((el) => getComputedStyle(el).scale)).toBe('none')
    // and Pell stays in his corner
    expect(await page.locator('.papers-placard-bust').evaluate((el) => getComputedStyle(el).scale)).toBe('none')
  })
})

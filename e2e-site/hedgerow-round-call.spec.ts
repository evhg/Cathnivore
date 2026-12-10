import { expect, test, type Page } from '@playwright/test'

// Plan item 942: a round is called as Hollowell's dispatch: the stage carries `data-round-call` from the round's own
// event (the frame after it is sent) and drops it within 1.6 s; the card (240 px+ on a phone, 360 px+ at D) never meets the purse or
// the Go button; in 3D the depot's shutter rolls up with it.
type HG = { game(): unknown; sendWave(g: unknown, forced?: boolean): { ok: boolean }; depotShutter3d(): number | null }

async function open(page: Page, mode: '2d' | '3d', reduced = false) {
  if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/hedgerow/?sandbox=1&2d')
  await page.evaluate(() => {
    const stars: Record<string, number> = {}
    for (let i = 1; i < 27; i++) stars[String(i)] = 3
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { 27: true }, seen: {}, tips: { all: true } }))
  })
  await page.goto(`/hedgerow/?sandbox=1&level=27${mode === '2d' ? '&2d' : ''}`)
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 60_000 })
  if (mode === '3d') await page.waitForTimeout(4000)
}

async function call(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{ seen: number; gone: number; box: number[]; purse: number[]; go: number[]; width: number; clip: string; s0: number; sMax: number; probe: number }>((done) => {
        const stage = document.querySelector<HTMLElement>('.stage')!
        const hg = (window as unknown as { hedgerow: HG }).hedgerow
        const r = (e: Element | null) => (e ? ((b) => [b.left, b.top, b.right, b.bottom])(e.getBoundingClientRect()) : [0, 0, 0, 0])
        let seen = -1
        let box: number[] = []
        let clip = ''
        // a 1.35 s probe timer set beside the call's own: under SwiftShader a 3D frame blocks the main thread for
        // seconds, so both timers fire late together (5.9 s seen on CI); the call is judged against the probe there
        let probe = -1
        const sh = () => hg.depotShutter3d() ?? 0
        const s0 = sh()
        let sMax = s0
        const sample = setInterval(() => (sMax = Math.max(sMax, sh())), 30)
        const t0 = performance.now()
        const obs = new MutationObserver(() => {
          const t = performance.now() - t0
          if (stage.dataset.roundCall && seen < 0) {
            seen = t
            window.setTimeout(() => (probe = performance.now() - t0), 1350)
            clip = getComputedStyle(document.querySelector('.banner.call')!).clipPath
            // its box once the wipe is through
            setTimeout(() => (box = r(document.querySelector('.banner.call'))), 400)
          } else if (!stage.dataset.roundCall && seen >= 0) {
            obs.disconnect()
            const card = document.querySelector('.banner.call')
            const out = { seen, gone: t, box, purse: r(document.getElementById('hud-marks')), go: r(document.getElementById('btn-send')), width: card ? card.getBoundingClientRect().width : 0, clip, s0, sMax, probe }
            // (the shutter is judged in the round's own time, not the wall's: it opens over 0.6 s of play, and a
            // frame steps at most 0.1 s, so at CI's 1 fps phone 3D the call's 2 s of wall time drew 2-3 frames and
            // the shutter stood 0.33-0.5 up: e2e red on e7ebc0f71. Sampled on until the round's clock passes 0.8 s.)
            const clock = () => (hg.game() as { waveClock?: number }).waveClock ?? 9
            const until = performance.now() + 30_000
            const wait = setInterval(() => {
              if (clock() < 0.8 && performance.now() < until) return
              clearInterval(wait)
              clearInterval(sample)
              done({ ...out, sMax })
            }, 30)
          }
        })
        obs.observe(stage, { attributes: true, attributeFilter: ['data-round-call'] })
        hg.sendWave(hg.game(), true)
      }),
  )
}

const meets = (a: number[], b: number[]) => a[0]! < b[2]! && b[0]! < a[2]! && a[1]! < b[3]! && b[1]! < a[3]!

for (const mode of ['2d', '3d'] as const) {
  test(`level 27 (${mode}): the round is called as Hollowell's dispatch`, async ({ page }) => {
    test.setTimeout(180_000)
    await open(page, mode)
    const m = await call(page)
    const s = JSON.stringify(m)
    // (headless 3D steps the sim a few frames a second, so the send-to-call time is held in 2D; the call's own
    // length in both)
    // (the call is set in the round's own event; 400 ms and 3 s leave room for a loaded runner, where a 1.35 s timer
    // fired at 2.06 s beside a 3D spec)
    // (round events are handled on the next drawn frame, so this is frame latency on a loaded runner: 408 ms seen)
    if (mode === '2d') expect(m.seen, s).toBeLessThanOrEqual(1000)
    // (in 3D the call's length is measured past the probe's own lateness: a long frame delays both)
    if (mode === '2d') expect(m.gone - m.seen, s).toBeLessThanOrEqual(1600)
    else expect(m.gone - Math.max(m.seen + 1350, m.probe < 0 ? m.gone : m.probe), s).toBeLessThanOrEqual(1600)
    const phone = (page.viewportSize()?.width ?? 0) < 600
    expect(m.box[2]! - m.box[0]!, s).toBeGreaterThanOrEqual(phone ? 240 : 360)
    expect(meets(m.box, m.purse), s).toBe(false)
    expect(meets(m.box, m.go), s).toBe(false)
    await expect(page.locator('.banner.call .call-head')).toHaveText(/Hollowell/i)
    // the depot's shutter rolls up during the call (sampled through it: it shuts again 2.5 s into the round)
    if (mode === '3d') expect(m.sMax, s).toBeGreaterThanOrEqual(Math.min(1, m.s0 + 0.4))
  })
}

test('under reduced motion the call fades, with no wipe', async ({ page }) => {
  await open(page, '2d', true)
  const m = await call(page)
  expect(m.seen).toBeLessThanOrEqual(1000)
  expect(m.clip).toBe('none')
})

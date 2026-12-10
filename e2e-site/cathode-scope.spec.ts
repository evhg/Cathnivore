import { expect, test, type Page } from './own-gpu'

// Plan item 953: the Ghost's scope as a staged noir shot. Scoped in with the Widowmaker the lens is 70% or more of
// the screen's short side, the street is magnified 4x or more, holding the breath shows its arc, and a scoped
// headshot kill drops time to 0.4 or less and keeps a halftone still for the debrief (under reduced motion: no slow
// motion, the lens fades).

type C = {
  stats: { frames: number }
  job?: unknown
  world: { camera: { fov: number } }
  input: { forced: Record<string, boolean> }
  arsenal: { owned: Set<string>; equipId(id: string): void; holdAim: boolean; scopedIn: boolean; anim: { aim: number } }
  combat: { bus: { emit(ev: string, data: unknown): void }; clock: number }
  killcamState(): { scale: number }
  scopeBeats?: number
  visitStills(): Array<{ caption: string; src: string }>
}
type W = { cathode: C }

async function scopeIn(page: Page): Promise<number> {
  await page.goto('/nightshift/')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?play&class=ghost&rs=0.5')
  await page.waitForFunction(() => {
    const c = (window as unknown as Partial<W>).cathode
    return !!c?.job && c.stats.frames >= 3
  }, null, { timeout: 200_000 })
  // The case file eases out over the first frames on a desktop.
  await page.waitForFunction(() => !String(document.elementsFromPoint(innerWidth / 2, innerHeight / 2)[0]?.className).includes('loading'), null, { timeout: 200_000 })
  const fov = await page.evaluate(() => (window as unknown as W).cathode.world.camera.fov)
  await page.evaluate(() => {
    const c = (window as unknown as W).cathode
    c.arsenal.owned.add('widowmaker')
    c.arsenal.equipId('widowmaker')
    c.arsenal.holdAim = true
  })
  await page.waitForFunction(() => (window as unknown as W).cathode.arsenal.scopedIn, null, { timeout: 200_000 })
  return fov
}

/** A scoped sniper headshot kill, as combat's bus tells it. */
const headshot = (page: Page) =>
  page.evaluate(() => {
    const c = (window as unknown as W).cathode
    c.combat.bus.emit('kill', { t: c.combat.clock, targetUid: 'none', headshot: true, weaponCls: 'sniper', last: false })
  })

test.describe("NIGHT SHIFT: the Ghost's scope (plan item 953)", () => {
  test('the lens fills 70% of the short side and magnifies 4x or more', async ({ page, hasTouch }) => {
    test.setTimeout(500_000)
    await page.setViewportSize(hasTouch ? { width: 844, height: 390 } : { width: 1440, height: 900 })
    const unscoped = await scopeIn(page)
    // scopedIn is true from 85% of the raise; the zoom eases with it, so read the lens once the raise is home
    // (a fixed wait read 3.5x on a loaded CI runner while the raise was still easing).
    await page.waitForFunction(() => (window as unknown as W).cathode.arsenal.anim.aim > 0.995, null, { timeout: 200_000 })
    await page.waitForTimeout(500)
    const r = await page.evaluate(() => {
      const lens = document.querySelector('.hud-lens')!.getBoundingClientRect()
      const ring = document.querySelector('.hud-lens-ring')!.getBoundingClientRect()
      const wp = document.querySelector('.hud-wp')
      return {
        lens: lens.width / Math.min(innerWidth, innerHeight),
        ring: ring.width > lens.width,
        fov: (window as unknown as W).cathode.world.camera.fov,
        wpShown: !!wp && getComputedStyle(wp).display !== 'none',
      }
    })
    expect(r.lens).toBeGreaterThanOrEqual(0.7)
    expect(r.ring).toBe(true)
    // A target's projected height scales with 1 / tan(fov / 2).
    const t = (f: number) => Math.tan((f * Math.PI) / 360)
    expect(t(unscoped) / t(r.fov)).toBeGreaterThanOrEqual(4)
    // Through the glass the street is the subject: the waypoint chip steps out.
    expect(r.wpShown).toBe(false)
  })

  test('holding the breath shows its arc; a scoped headshot slows time to 0.4 or less', async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'the keyboard holds the breath; the beat is the same on both')
    test.setTimeout(500_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await scopeIn(page)
    const hold = await page.evaluateHandle(() => setInterval(() => ((window as unknown as W).cathode.input.forced = { sprint: true }), 30))
    // Held, the arc shows: read in the one check (a separate read raced the HUD's next frame on CI, 2026-12-10).
    await page.waitForFunction(() => {
      const scope = document.querySelector<HTMLElement>('.hud-scope')
      const arc = scope?.querySelector('.hud-breath')
      return scope?.dataset.breath === 'held' && !!arc && getComputedStyle(arc).opacity === '1'
    }, null, { timeout: 60_000 })
    await page.evaluate((h) => clearInterval(h as unknown as number), hold)
    await headshot(page)
    await page.waitForFunction(() => ((window as unknown as W).cathode.scopeBeats ?? 0) >= 1, null, { timeout: 60_000 })
    await expect.poll(() => page.evaluate(() => (window as unknown as W).cathode.killcamState().scale), { timeout: 20_000, intervals: [50] }).toBeLessThanOrEqual(0.4)
    // The beat is 0.8 s held and 0.15 s out in real time, and a frame advances it by 50 ms at most, so under
    // SwiftShader it takes about 19 frames: judge the return in frames (a slow runner drew under 1 fps here).
    const slowAt = await page.evaluate(() => (window as unknown as W).cathode.stats.frames)
    await page.waitForFunction(() => (window as unknown as W).cathode.killcamState().scale === 1, null, { timeout: 200_000 })
    expect(await page.evaluate(() => (window as unknown as W).cathode.stats.frames) - slowAt).toBeLessThanOrEqual(40)
    // The frame, kept as a halftone still for the debrief.
    await expect
      .poll(() => page.evaluate(() => (window as unknown as W).cathode.visitStills().find((x) => x.caption.includes('Through the glass'))?.src.slice(0, 15) ?? ''), { timeout: 30_000 })
      .toBe('data:image/jpeg')
  })

  test('reduced motion: a headshot fades the lens, no slow motion', async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'one layout is enough')
    test.setTimeout(500_000)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 900 })
    await scopeIn(page)
    await headshot(page)
    await page.waitForFunction(() => ((window as unknown as W).cathode.scopeBeats ?? 0) >= 1, null, { timeout: 60_000 })
    expect(await page.evaluate(() => document.querySelector('.hud-scope')!.classList.contains('is-beat-fade'))).toBe(true)
    const scales: number[] = []
    for (let i = 0; i < 6; i++) {
      scales.push(await page.evaluate(() => (window as unknown as W).cathode.killcamState().scale))
      await page.waitForTimeout(200)
    }
    expect(Math.min(...scales)).toBe(1)
  })
})

import { expect, test } from './own-gpu'

// Plan item 57: the Drowned Market has people on it (walkers under umbrellas, vendors at the stalls, people in the
// doorways, riders), and they scatter when shooting starts: duck, then run for the exits, away from the shooter.

type V3 = { x: number; y: number; z: number; clone(): V3; set(x: number, y: number, z: number): V3; project(c: unknown): V3; addScaledVector(v: V3, k: number): V3 }
type Person = { x: number; y: number; z: number; mood: string; role: string }
type C = {
  stats: { frames: number }
  player: { pos: { x: number; z: number } }
  world: {
    fx: { muzzle(pos: V3, dir: V3, size: number): void }
    camera: { position: V3; getWorldDirection(v: V3): V3 }
    street?: { snapshot(): Person[]; shot(x: number, z: number): void; nearCount?(): number }
    scene: { getObjectByName(n: string): { geometry: { instanceCount: number } } | undefined; traverse(f: (o: { name: string; visible: boolean }) => void): void }
  }
}

test.describe('NIGHT SHIFT street life (plan item 57)', () => {
  test('at D, a dozen people on screen at the market spawn; one shot and they move away from Cath', async ({ ownBrowser: browser, hasTouch, baseURL }) => {
    test.skip(hasTouch, 'the desktop view (D)')
    test.setTimeout(400_000)
    const ctx = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } })
    await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'high' })))
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto('/nightshift/?play&class=gunslinger&district=market&rs=0.5')
    await page.waitForFunction(() => ((window as unknown as { cathode?: C }).cathode?.stats.frames ?? 0) >= 3, null, { timeout: 240_000 })

    const census = () =>
      page.evaluate(() => {
        const c = (window as unknown as { cathode: C }).cathode
        const people = c.world.street?.snapshot() ?? []
        const cam = c.world.camera
        let onScreen = 0
        for (const s of people) {
          if (s.mood === 'gone') continue
          const v = cam.position.clone().set(s.x, s.y + 1.2, s.z).project(cam)
          if (v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1) onScreen++
        }
        // Plan item 719: and near enough to read (on screen within 20 m), the first stall's vendor among them.
        let close = 0
        let vendor = 0
        for (const s of people) {
          if (s.mood === 'gone' || Math.hypot(s.x - c.player.pos.x, s.z - c.player.pos.z) > 20) continue
          const v = cam.position.clone().set(s.x, s.y + 1.2, s.z).project(cam)
          if (v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1) {
            close++
            if (s.role === 'vendor') vendor++
          }
        }
        const near = people.filter((s) => Math.hypot(s.x - c.player.pos.x, s.z - c.player.pos.z) < 30)
        const mean = near.reduce((n, s) => n + Math.hypot(s.x - c.player.pos.x, s.z - c.player.pos.z), 0) / Math.max(1, near.length)
        return { onScreen, close, vendor, mean, near: near.length, scared: people.filter((s) => s.mood === 'duck' || s.mood === 'flee' || s.mood === 'gone').length }
      })

    const calm = await census()
    expect(calm.onScreen).toBeGreaterThanOrEqual(12)
    expect(calm.near).toBeGreaterThanOrEqual(8)
    expect(calm.close).toBeGreaterThanOrEqual(6)
    expect(calm.vendor).toBeGreaterThanOrEqual(1)
    expect(calm.scared).toBe(0)
    // The rain on them: umbrella drips and footstep splashes are drawing (high tier).
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { cathode: C }).cathode.world.scene.getObjectByName('streetwet')?.geometry.instanceCount ?? 0), { timeout: 20_000 })
      .toBeGreaterThan(5)

    // One shot from where she stands (she starts with the baton, so it's fired as every gun fires: through the muzzle
    // flash, which is where the street hears it). Everyone in earshot ducks, then runs; within 3 s their mean distance
    // from her has risen.
    await page.evaluate(() => {
      const w = (window as unknown as { cathode: C }).cathode.world
      const dir = w.camera.getWorldDirection(w.camera.position.clone())
      w.fx.muzzle(w.camera.position.clone().addScaledVector(dir, 0.6), dir, 0.7)
    })
    await expect.poll(async () => (await census()).scared, { timeout: 10_000 }).toBeGreaterThanOrEqual(8)
    // Polled, not read once after 3 s of wall clock: on a loaded CI runner SwiftShader can draw no frame in those 3 s,
    // and the street, which moves by the sim's clock, read an exact tie (18.05 > 18.05, E2E red 2026-11-16).
    await expect.poll(async () => (await census()).mean, { timeout: 30_000 }).toBeGreaterThan(calm.mean)
    expect(errors).toEqual([])
    await ctx.close()
  })

  test('at L on the phone tier, 6+ people near enough to read from the market spawn, the first stall staffed (plan item 719)', async ({ ownBrowser: browser, hasTouch, baseURL }) => {
    test.skip(hasTouch, 'one run is enough: the phone tier is forced here')
    test.setTimeout(400_000)
    const ctx = await browser.newContext({ baseURL, viewport: { width: 844, height: 390 } })
    await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full' })))
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto('/nightshift/?play&class=gunslinger&district=market&rs=0.5&quality=phone')
    await page.waitForFunction(() => ((window as unknown as { cathode?: C }).cathode?.stats.frames ?? 0) >= 3, null, { timeout: 240_000 })
    const close = await page.evaluate(() => {
      const c = (window as unknown as { cathode: C }).cathode
      const cam = c.world.camera
      const roles: string[] = []
      for (const s of c.world.street?.snapshot() ?? []) {
        if (s.mood === 'gone' || Math.hypot(s.x - c.player.pos.x, s.z - c.player.pos.z) > 20) continue
        const v = cam.position.clone().set(s.x, s.y + 1.2, s.z).project(cam)
        if (v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1) roles.push(s.role)
      }
      return roles
    })
    expect(close.length).toBeGreaterThanOrEqual(6)
    expect(close).toContain('vendor')
    expect(close).toContain('shopper')
    // Plan item 777: the nearest of them are drawn as the near figure (head, hair, hands, a hem), not the far block.
    const near = await page.evaluate(() => {
      const c = (window as unknown as { cathode: C }).cathode
      let shown = 0
      c.world.scene.traverse((o) => { if (o.name === 'streetlife-near' && o.visible) shown++ })
      return { count: c.world.street?.nearCount?.() ?? 0, shown }
    })
    expect(near.count).toBeGreaterThanOrEqual(3)
    expect(near.shown).toBeGreaterThanOrEqual(2)
    expect(errors).toEqual([])
    await ctx.close()
  })

  test('at D, the Plaza rally scatters too: a shot among them and they run', async ({ ownBrowser: browser, hasTouch, baseURL }) => {
    test.skip(hasTouch, 'the desktop view (D)')
    test.setTimeout(400_000)
    const ctx = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } })
    await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'high' })))
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto('/nightshift/?play&class=gunslinger&district=plaza&rs=0.5')
    await page.waitForFunction(() => ((window as unknown as { cathode?: C }).cathode?.stats.frames ?? 0) >= 3, null, { timeout: 240_000 })
    const rally = () =>
      page.evaluate(() => {
        const people = (window as unknown as { cathode: C }).cathode.world.street?.snapshot() ?? []
        const r = people.filter((s) => s.role === 'rally')
        const below = r.filter((s) => Math.hypot(s.x, s.z + 16) < 14)
        return { n: r.length, below: below.length, scared: r.filter((s) => s.mood !== 'calm').length, spread: r.reduce((n, s) => n + Math.hypot(s.x, s.z + 16), 0) / Math.max(1, r.length) }
      })
    const calm = await rally()
    expect(calm.n).toBeGreaterThan(30)
    expect(calm.scared).toBe(0)
    // A shot in the middle of the crowd below the steps (plaza.ts packs the rally round (0, -16)).
    await page.evaluate(() => (window as unknown as { cathode: C }).cathode.world.street?.shot(0, -16))
    await expect.poll(async () => (await rally()).scared, { timeout: 10_000 }).toBeGreaterThanOrEqual(calm.below)
    // Sim time runs at the frame rate, and SwiftShader under a full gate run manages a few fps: give the scatter time.
    await expect.poll(async () => (await rally()).spread, { timeout: 180_000 }).toBeGreaterThan(calm.spread + 1)
    expect(errors).toEqual([])
    await ctx.close()
  })
})

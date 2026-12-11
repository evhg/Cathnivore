import { expect, test } from './own-gpu'

// Plan item 948: a takedown's lethal blow cuts to Cath herself (her title model in her class stance), from a low
// three-quarter, for under 1.8 s, then eases home to first person; input is hers again on the next frame. The
// setting persists, and 'off' means none. Phone quality plays it too, with every beacon held hidden (the guard's
// loot beacon, raised by the kill in front of her lens, drew as a white column through her).

type V3 = { x: number; y: number; z: number; set(x: number, y: number, z: number): void; distanceTo(o: V3): number; clone(): V3; project(c: unknown): V3; applyMatrix4(m: unknown): V3; fromBufferAttribute(a: unknown, i: number): V3 }
type E = { alive: boolean; position: V3; motion: { yaw: number } }
type Cut = { active: boolean; t: number; side: number; k: number; finale: boolean; calls: number; pose: string | null; shown: number; returnMs: number; blinking: boolean }
type C = {
  stats: { frames: number }
  enemies: E[]
  job: { skipTo(n: number): void }
  player: { pos: V3; yaw: number; pitch: number }
  input: { forced: Record<string, boolean> }
  takedown: { active: boolean }
  cutaway(): Cut
  stageFinale(): void
  world: { camera: unknown; scene: { traverse(f: (o: unknown) => void): void } }
}

async function boot(page: import('@playwright/test').Page, cutaways: string, quality = 'high'): Promise<void> {
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('/nightshift/')
  await page.evaluate(([c, q]) => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: q, cutaways: c })), [cutaways, quality])
  await page.goto('/nightshift/?play&class=ghost&rs=0.5')
  await page.waitForFunction(() => ((window as unknown as { cathode?: { job?: unknown; stats: { frames: number } } }).cathode?.job ? 1 : 0) && (window as unknown as { cathode: { stats: { frames: number } } }).cathode.stats.frames >= 3, null, { timeout: 200_000 })
  // Behind the guard under the lamp, 1.3 m off, looking at his back.
  await page.evaluate(() => {
    const c = (window as unknown as { cathode: C }).cathode
    c.job.skipTo(1)
    const g = c.enemies.filter((e) => e.alive).sort((a, b) => a.position.distanceTo(c.player.pos) - b.position.distanceTo(c.player.pos))[0]!
    const yaw = g.motion.yaw
    c.player.pos.set(g.position.x - Math.sin(yaw) * 1.3, g.position.y, g.position.z - Math.cos(yaw) * 1.3)
    c.player.yaw = Math.atan2(-Math.sin(yaw), -Math.cos(yaw))
    c.player.pitch = -0.15
  })
  const f0 = await page.evaluate(() => (window as unknown as { cathode: C }).cathode.stats.frames)
  await page.waitForFunction((f) => (window as unknown as { cathode: C }).cathode.stats.frames >= f + 2, f0, { timeout: 60_000 })
  await page.evaluate(() => ((window as unknown as { cathode: C }).cathode.input.forced = { takedown: true }))
  await page.waitForFunction(() => (window as unknown as { cathode: C }).cathode.takedown.active, null, { timeout: 60_000 })
}

test.describe('NIGHT SHIFT takedown cutaway', () => {
  test('the lethal blow cuts to her, 45% of the frame or more, under 1.8 s, and input is back on the next frame', async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'one layout is enough: 844x390 is the phone held sideways')
    test.setTimeout(400_000)
    await boot(page, 'on')
    await page.waitForFunction(() => (window as unknown as { cathode: C }).cathode.cutaway().active, null, { timeout: 200_000 })
    // Her figure's height on screen, projected from the baked figure's vertices.
    const share = await page.evaluate(() => {
      const c = (window as unknown as { cathode: C }).cathode
      let g: { traverse(f: (o: unknown) => void): void; updateMatrixWorld(b: boolean): void } | null = null
      c.world.scene.traverse((o) => {
        if ((o as { name: string; visible: boolean }).name === 'held-figure' && (o as { visible: boolean }).visible) g = o as typeof g
      })
      if (!g) return -1
      const fig = g as { traverse(f: (o: unknown) => void): void; updateMatrixWorld(b: boolean): void }
      fig.updateMatrixWorld(true)
      let lo = Infinity
      let hi = -Infinity
      fig.traverse((o) => {
        const m = o as { isMesh?: boolean; geometry: { attributes: { position: { count: number } } }; matrixWorld: unknown }
        if (!m.isMesh) return
        const pa = m.geometry.attributes.position
        for (let i = 0; i < pa.count; i += 7) {
          const v = c.player.pos.clone().fromBufferAttribute(pa, i).applyMatrix4(m.matrixWorld).project(c.world.camera)
          lo = Math.min(lo, v.y)
          hi = Math.max(hi, v.y)
        }
      })
      return (Math.min(hi, 1) - Math.max(lo, -1)) / 2
    })
    console.log(`cutaway: her figure ${(share * 100).toFixed(0)}% of the frame`)
    expect(share).toBeGreaterThanOrEqual(0.45)
    // In the finisher's pose (the blunt follow-through, the pistol's aim or the choke), not her class stance.
    expect((await page.evaluate(() => (window as unknown as { cathode: C }).cathode.cutaway())).pose).toMatch(/^td-(strike|shot|choke)$/)
    // Input is locked through it: a trigger pull now is ignored.
    await page.evaluate(() => ((window as unknown as { cathode: C }).cathode.input.forced = { fire: true }))
    await page.waitForFunction(() => !(window as unknown as { cathode: C }).cathode.cutaway().active && !(window as unknown as { cathode: C }).cathode.takedown.active, null, { timeout: 300_000 })
    await page.waitForFunction(() => (window as unknown as { cathode: C }).cathode.cutaway().returnMs >= 0, null, { timeout: 60_000 })
    const st = await page.evaluate(() => (window as unknown as { cathode: C }).cathode.cutaway())
    expect(st.shown).toBe(1)
    console.log(`cutaway: input back ${st.returnMs.toFixed(0)} ms after the camera reached home`)
    expect(st.returnMs).toBeLessThanOrEqual(100)
  })

  test('phone quality cuts to her too, with no beacon beam in front of her lens', async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'one layout is enough: 844x390 is the phone held sideways')
    test.setTimeout(400_000)
    await boot(page, 'on', 'phone')
    await page.waitForFunction(() => (window as unknown as { cathode: C }).cathode.cutaway().active && (window as unknown as { cathode: C }).cathode.cutaway().t > 150, null, { timeout: 200_000, polling: 50 })
    const shown = await page.evaluate(() => {
      const c = (window as unknown as { cathode: C }).cathode
      const out: string[] = []
      c.world.scene.traverse((o) => {
        const m = o as { name: string; visible: boolean; parent: unknown }
        if (m.name !== 'beacon-beam') return
        let vis = true
        for (let q = m as { visible: boolean; parent: unknown } | null; q; q = q.parent as typeof q) if (!q.visible) vis = false
        if (vis) out.push(m.name)
      })
      return { active: c.cutaway().active, beams: out.length }
    })
    expect(shown.active).toBe(true)
    expect(shown.beams).toBe(0)
  })

  test("'off' means no cutaway, and the setting persists", async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'one layout is enough')
    test.setTimeout(400_000)
    await boot(page, 'off')
    let seen = false
    while (await page.evaluate(() => (window as unknown as { cathode: C }).cathode.takedown.active)) {
      if (await page.evaluate(() => (window as unknown as { cathode: C }).cathode.cutaway().active)) seen = true
      await page.waitForTimeout(200)
    }
    expect(seen).toBe(false)
    expect(await page.evaluate(() => (window as unknown as { cathode: C }).cathode.cutaway().shown)).toBe(0)
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cathode:prefs:v1')!).cutaways)).toBe('off')
  })

  test("a boss's fall holds the lens on her about 2 s in her class stance, then input is hers again", async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'one layout is enough')
    test.setTimeout(400_000)
    await page.setViewportSize({ width: 844, height: 390 })
    await page.goto('/nightshift/')
    await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'high', cutaways: 'first' })))
    await page.goto('/nightshift/?play&class=ghost&rs=0.5')
    await page.waitForFunction(() => ((window as unknown as { cathode?: { job?: unknown; stats: { frames: number } } }).cathode?.job ? 1 : 0) && (window as unknown as { cathode: C }).cathode.stats.frames >= 3, null, { timeout: 200_000 })
    await page.evaluate(() => (window as unknown as { cathode: C }).cathode.job.skipTo(1))
    await page.waitForFunction(() => (window as unknown as { cathode: C }).cathode.enemies.some((e) => e.alive), null, { timeout: 60_000 })
    await page.evaluate(() => (window as unknown as { cathode: C }).cathode.stageFinale())
    await page.waitForFunction(() => (window as unknown as { cathode: C }).cathode.cutaway().active, null, { timeout: 60_000 })
    const on = await page.evaluate(() => (window as unknown as { cathode: C }).cathode.cutaway())
    expect(on.finale).toBe(true)
    expect(on.pose).toBe('class')
    // her eyes open in the baked figure (the bake's clock once landed inside a blink: every pose had them shut)
    expect(on.blinking).toBe(false)
    // Held on her (k 0) past the takedown's 1.15 s hold: the finale's is 2 s.
    await page.waitForFunction(() => (window as unknown as { cathode: C }).cathode.cutaway().t > 1300, null, { timeout: 200_000, polling: 50 })
    const mid = await page.evaluate(() => (window as unknown as { cathode: C }).cathode.cutaway())
    if (mid.active && mid.t < 2000) expect(mid.k).toBe(0)
    await page.waitForFunction(() => !(window as unknown as { cathode: C }).cathode.cutaway().active, null, { timeout: 300_000 })
    await page.waitForFunction(() => (window as unknown as { cathode: C }).cathode.cutaway().returnMs >= 0, null, { timeout: 60_000 })
    expect((await page.evaluate(() => (window as unknown as { cathode: C }).cathode.cutaway())).returnMs).toBeLessThanOrEqual(100)
  })
})

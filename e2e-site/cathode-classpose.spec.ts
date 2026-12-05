import { expect, test } from './own-gpu'

// Plan item 180: Cath posed as each class. On the class pick she keeps each class's signature pose once its audition
// is done (the stage's data-class drives scene().figurePose()); a change of class blends over 300 ms (item 278) of the loop's
// time; her face reads (90 px+ tall at D, 45 at P) and her body meets neither the list nor the sheet at D.
type Box = { left: number; top: number; right: number; bottom: number }
type Pose = { kind: string | null; w: number; blendS: number; hand: [number, number, number]; prop: string | null; gap: number | null; strap: number | null; holster: number | null; joints: string; ready: number }
type S = { time: number; dressed: string | null; figurePose(): Pose; ready(): void; weaponInCoat(): { depth: number; gun: string | null }; faceBox(): Box; figureBox(body?: boolean): Box }
type F = { cathodeFront?: { scene: () => S | null } }

const CLASSES = ['ghost', 'butcher', 'gunslinger', 'wirewitch', 'fixer']
// Plan item 422: the signature gun each class holds in her posing hand on the pick.
// Plan item 449: the Ghost's stance carries her rifle slung on her back (her hand on the sling), not in her hand;
// the Gunslinger's revolver rides holstered (her hand over its grip) and the Butcher's shotgun stands on her shoulder.
const HELD: Record<string, string | null> = { ghost: null, butcher: 'shotgun', gunslinger: null, wirewitch: 'smg', fixer: 'launcher' }

test('each class holds its own pose on the pick, blended in 600 ms of loop time', async ({ page, hasTouch }) => {
  test.setTimeout(300_000)
  await page.setViewportSize(hasTouch ? { width: 390, height: 844 } : { width: 1440, height: 900 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => {
    localStorage.clear()
    localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' }))
  })
  await page.goto('/nightshift/?play&rs=0.5')
  await expect(page.locator('.cp')).toBeVisible({ timeout: 60_000 })
  const pose = () => page.evaluate(() => (window as unknown as F).cathodeFront?.scene()?.figurePose() ?? null)
  await expect.poll(async () => (await pose())?.kind ?? null, { timeout: 200_000 }).toBe('ghost')
  const hands: Record<string, Pose['hand']> = {}
  const joints: Record<string, string> = {}
  for (const cls of [...CLASSES.slice(1), 'ghost']) {
    // An upright phone picks by page dot (item 245 hid the names' row there).
    await page.locator(`${hasTouch ? '.cp-dot' : '.cp-opt'}[data-cls=${cls}]`).click()
    await expect(page.locator('.cp')).toHaveAttribute('data-class', cls)
    // Settled: the new class's stance at full weight. The blend's own length is measured on the loop's clock (headless
    // WebGL draws a few frames a second, so wall time says little).
    await expect.poll(async () => {
      const p = await pose()
      return p?.kind === cls && p.w === 1
    }, { timeout: 60_000 }).toBe(true)
    const blend = (await pose())!.blendS
    // Wait for the audition to end, so what's measured is the held stance, not the audition passing through.
    await page.waitForFunction(() => {
      const s = (window as unknown as F).cathodeFront!.scene()!
      return (s as unknown as { vignette: unknown }).vignette === null
    }, null, { timeout: 120_000 })
    const p = (await pose())!
    expect(p.kind).toBe(cls)
    hands[cls] = p.hand
    joints[cls] = p.joints
    // Plan item 422: her class's gun in her hand, its mesh within 3 cm of her palm.
    expect(p.prop, cls).toBe(HELD[cls])
    if (HELD[cls]) expect(p.gap ?? 1, cls).toBeLessThanOrEqual(0.03)
    // Plan item 859: the Ghost's hand closes on her sling, the middle of its curl within 3 cm of the webbing (it hung
    // open 16.5 cm off it, over the scarf).
    if (cls === 'ghost') expect(p.strap ?? 1, 'ghost hand on the sling').toBeLessThanOrEqual(0.03)
    // ... and no free hand in the air: the Gunslinger's hovers over her holstered revolver (item 449), within 12 cm of it.
    if (cls === 'gunslinger') expect(p.holster ?? 1, 'gunslinger hand over the holster').toBeLessThanOrEqual(0.12)
    // Plan item 449: no weapon (in her hand, slung or holstered) goes into her coat by more than 5 mm.
    const inCoat = await page.evaluate(() => (window as unknown as F).cathodeFront!.scene()!.weaponInCoat())
    expect(inCoat.depth, `${cls} ${JSON.stringify(inCoat)}`).toBeLessThanOrEqual(0.005)
    // The blend takes 300 ms of loop time (plan item 278; a long frame can overshoot a step; 600 ms is the line).
    expect(blend, cls).toBeGreaterThan(0)
    expect(blend, cls).toBeLessThanOrEqual(0.6)
    const m = await page.evaluate(() => {
      const s = (window as unknown as F).cathodeFront!.scene()!
      const b = (q: string) => {
        const e = document.querySelector(q)
        if (!e) return null
        const r = e.getBoundingClientRect()
        return r.width ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null
      }
      return { face: s.faceBox(), body: s.figureBox(true), list: b('.cp-left'), sheet: b('.cp-sheet') }
    })
    const msg = JSON.stringify(m)
    // Owner, 2026-11-08: head to toe on the pick, so an upright phone's face is 45 px or more (was 70 knees-up), as
    // cathode-classpick.spec has it.
    expect(m.face.bottom - m.face.top, msg).toBeGreaterThanOrEqual(hasTouch ? 45 : 90)
    // Plan item 422: an upright phone stands her 45% of the screen's height or more (her box, head to the feet behind
    // the tabs; she stood 34-38% before the gun's plate went compact).
    if (hasTouch) expect(m.body.bottom - m.body.top, msg).toBeGreaterThanOrEqual(0.45 * 844)
    if (!hasTouch) for (const o of [m.list, m.sheet]) if (o) expect(m.body.left < o.right && m.body.right > o.left, msg).toBe(false)
  }
  // A different pose per class: her posing hand in a different place for each (5 cm apart at least).
  const keys = Object.keys(hands)
  for (let i = 0; i < keys.length; i++)
    for (let j = i + 1; j < keys.length; j++) {
      const a = hands[keys[i]!]!
      const b = hands[keys[j]!]!
      expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), JSON.stringify(hands)).toBeGreaterThan(0.05)
    }
  // Plan item 422: and five different sets of joint angles (arm, chest, pelvis, head).
  expect(new Set(Object.values(joints)).size, JSON.stringify(joints)).toBe(5)
  // Plan item 449: the commit (the hold complete) squares her up to the lens: her hips, chest and head turn from the
  // Ghost's held stance, still on her carry (the rifle slung, nothing in her hand, nothing in the coat).
  await page.evaluate(() => (window as unknown as F).cathodeFront!.scene()!.ready())
  await expect.poll(async () => (await pose())?.ready ?? 0, { timeout: 60_000 }).toBe(1)
  const sq = (await pose())!
  expect(sq.joints).not.toBe(joints.ghost)
  expect(sq.prop).toBe(HELD.ghost)
  const inCoat = await page.evaluate(() => (window as unknown as F).cathodeFront!.scene()!.weaponInCoat())
  expect(inCoat.depth, JSON.stringify(inCoat)).toBeLessThanOrEqual(0.005)
})

// Plan item 579: each class's held stance has its own outline: her silhouettes (scene().figureMask(), her projected
// triangles on a 4 px grid) for any two classes differ by 12% or more (1 - IoU) on the class pick still.
test('her five class stances have five outlines (1 - IoU 0.12+ for every pair)', async ({ page, hasTouch }) => {
  // One page load of the 3D street (five loads under SwiftShader ran past CI's budget, 991b02d3): the pick's own
  // class switch (the tabs' onSelect, scene().wardrobe) dresses her in each class in turn.
  test.setTimeout(400_000)
  await page.setViewportSize(hasTouch ? { width: 390, height: 844 } : { width: 1440, height: 900 })
  await page.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full' })))
  type M = { w: number; h: number; bits: string }
  type G = { cathodeFront?: { ready?: boolean; scene: () => (S & { setTime(t: number): void; wardrobe(c: string | null, instant?: boolean): void; figureMask(cell?: number): M }) | null } }
  const masks: Record<string, string> = {}
  await page.goto(`/nightshift/?front=classpick&shot&t=8&class=ghost${hasTouch ? '&quality=phone' : ''}`)
  await page.waitForFunction(() => (window as unknown as G).cathodeFront?.ready, null, { timeout: 250_000 })
  for (const cls of CLASSES) {
    // setTime runs a second of her updates before it draws: the stance is held at full weight after one call.
    const r = await page.evaluate((c) => {
      const s = (window as unknown as G).cathodeFront!.scene()!
      s.wardrobe(c, true)
      s.setTime(20)
      return { pose: s.figurePose(), mask: s.figureMask(4) }
    }, cls)
    expect(r.pose.kind, cls).toBe(cls)
    expect(r.pose.w, cls).toBe(1)
    masks[cls] = r.mask.bits
  }
  for (let i = 0; i < CLASSES.length; i++)
    for (let j = i + 1; j < CLASSES.length; j++) {
      const a = masks[CLASSES[i]!]!, b = masks[CLASSES[j]!]!
      let inter = 0, uni = 0
      for (let k = 0; k < a.length; k++) {
        const x = a[k] === '1', y = b[k] === '1'
        if (x && y) inter++
        if (x || y) uni++
      }
      expect(1 - inter / uni, `${CLASSES[i]}-${CLASSES[j]}`).toBeGreaterThanOrEqual(0.12)
    }
})

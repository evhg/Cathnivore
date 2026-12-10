import { expect, test, type Page } from './own-gpu'

// Plan item 29: the HUD guides without clutter. The compass tape's objective tick sits at the objective's true
// bearing, the weapon block's round count drops when she fires, and Cath's subtitle never meets the central 30%
// of the screen (where the crosshair and the fight are) at D or L.

type V3 = { x: number; y: number; z: number }
type C = {
  stats: { frames: number }
  job?: unknown
  player: { pos: V3; yaw: number }
  objective(): V3 | null
  input: { forced: Record<string, boolean> }
  hud: { subtitle(t: string): void; cathSpeak(line: string | null, face: string | null, ms: number): void }
  arsenal: { busy: boolean; owned: Set<string>; equipId(id: string): void; weapon: { id: string } }
}


async function boot(page: Page, size = { width: 844, height: 390 }): Promise<void> {
  await page.setViewportSize(size)
  await page.goto('/nightshift/')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?play&class=gunslinger&rs=0.5')
  await page.waitForFunction(() => {
    const c = (window as unknown as { cathode?: C }).cathode
    return !!c?.job && c.stats.frames >= 3
  }, null, { timeout: 200_000 })
}

test.describe('NIGHT SHIFT HUD (plan item 29)', () => {
  test('the compass tick sits within 5 degrees of the objective\'s bearing', async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'one layout is enough')
    test.setTimeout(400_000)
    await boot(page)
    // Face a few ways: each time, the tick on the tape matches the bearing worked out from the world.
    for (const turn of [0, 0.5, -0.7]) {
      const f0 = await page.evaluate((t) => {
        const c = (window as unknown as { cathode: C }).cathode
        c.player.yaw += t
        return c.stats.frames
      }, turn)
      await page.waitForFunction((f) => (window as unknown as { cathode: C }).cathode.stats.frames >= f + 2, f0, { timeout: 60_000 })
      const r = await page.evaluate(() => {
        const c = (window as unknown as { cathode: C }).cathode
        const o = c.objective()
        const tick = document.querySelector<HTMLElement>('.hud-compass-tick:not(.lt)')
        if (!o || !tick || tick.hidden) return null
        const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
        const rel = wrap(Math.atan2(o.x - c.player.pos.x, -(o.z - c.player.pos.z)) + c.player.yaw)
        return { rel, x: Number(tick.dataset.x), behind: tick.classList.contains('behind') }
      })
      expect(r).not.toBeNull()
      const span = Math.PI / 3
      if (Math.abs(r!.rel) > span) {
        // Behind the tape's span: pinned to the end on her side of it.
        expect(r!.behind).toBe(true)
        expect(r!.x).toBe(Math.sign(r!.rel))
      } else {
        expect(r!.behind).toBe(false)
        expect(Math.abs(r!.x * span - r!.rel) * (180 / Math.PI)).toBeLessThanOrEqual(5)
      }
    }
  })

  // Plan item 658: the first frame says where to walk: stage 0's objective is dead ahead under the crosshair, where an
  // unnamed marker steps back; its named plate stays, above the reticle, legible (12 px+) and on a dark plate.
  // Plan item 827: the plate hangs from a leader to the gem in the street.
  test('the first street frame names where to walk, clear of the crosshair', async ({ page, hasTouch }) => {
    test.setTimeout(400_000)
    await boot(page, hasTouch ? { width: 844, height: 390 } : { width: 1440, height: 900 })
    await page.waitForFunction(() => /UNDER THE LAMP/.test(document.querySelector('.hud-wp-dist')?.textContent ?? ''), null, { timeout: 60_000 })
    const r = await page.evaluate(() => {
      const wp = document.querySelector<HTMLElement>('.hud-wp')!
      const plate = document.querySelector<HTMLElement>('.hud-wp-dist')!
      const b = plate.getBoundingClientRect()
      const cs = getComputedStyle(plate)
      const cx = innerWidth / 2, cy = innerHeight / 2
      // Plan item 827: the tag hangs from a leader whose foot is on the projected marker (the street's gem), and the
      // tag's edge sits on the leader's other end.
      const lead = wp.querySelector<HTMLElement>('.hud-wp-lead')!.getBoundingClientRect()
      const flip = wp.classList.contains('flip')
      const px = parseFloat(wp.style.getPropertyValue('--px')), py = parseFloat(wp.style.getPropertyValue('--py'))
      const foot = flip ? [lead.right, lead.bottom] : [lead.left, lead.bottom]
      const head = flip ? [lead.left, lead.top] : [lead.right, lead.top]
      const edge = flip ? b.right : b.left
      return {
        text: plate.textContent, visible: cs.visibility !== 'hidden' && b.width > 0 && !wp.hidden, size: parseFloat(cs.fontSize), overCross: b.left < cx + 12 && b.right > cx - 12 && b.top < cy + 12 && b.bottom > cy - 12,
        worldMark: wp.classList.contains('world-mark'), leadLen: Math.hypot(lead.width, lead.height),
        rightFrac: b.right / innerWidth, footOff: Math.hypot(foot[0]! - px, foot[1]! - py), headOff: Math.hypot(head[0]! - edge, head[1]! - (b.top + b.bottom) / 2),
      }
    })
    expect(r.text).toMatch(/^UNDER THE LAMP \u00b7 \d+ m$/)
    expect(r.visible).toBe(true)
    expect(r.size).toBeGreaterThanOrEqual(12)
    expect(r.overCross).toBe(false)
    expect(r.worldMark).toBe(true)
    expect(r.leadLen).toBeGreaterThan(20)
    expect(r.footOff).toBeLessThanOrEqual(12)
    expect(r.headOff).toBeLessThanOrEqual(8)
    // Plan item 849: a dead-ahead tag hangs up and to the left, clear of the held weapon right of centre.
    expect(r.rightFrac).toBeLessThanOrEqual(0.55)
  })

  test('the round count drops when she fires', async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'one layout is enough')
    test.setTimeout(400_000)
    await boot(page)
    await page.evaluate(() => {
      const c = (window as unknown as { cathode: C }).cathode
      c.arsenal.owned.add('kestrel')
      c.arsenal.equipId('kestrel')
    })
    await page.waitForFunction(() => (window as unknown as { cathode: C }).cathode.arsenal.weapon.id === 'kestrel' && !(window as unknown as { cathode: C }).cathode.arsenal.busy, null, { timeout: 200_000 })
    const mag = page.locator('.hud-mag')
    await expect(mag).toBeVisible()
    await expect(mag).toHaveText(/^\d+$/)
    const before = Number(await mag.textContent())
    expect(before).toBeGreaterThan(0)
    await page.evaluate(() => ((window as unknown as { cathode: C }).cathode.input.forced = { fire: true }))
    await expect.poll(async () => Number(await mag.textContent()), { timeout: 60_000 }).toBeLessThan(before)
  })

  test('Cath\'s subtitle stays clear of the central 30% at L and D', async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'one layout is enough')
    test.setTimeout(400_000)
    await boot(page)
    const line = 'Cath: Somebody in this market knows where the Widowmaker went, and before the rain stops he is going to tell me all of it.'
    for (const size of [{ width: 844, height: 390 }, { width: 1440, height: 900 }]) {
      await page.setViewportSize(size)
      await page.evaluate((t) => (window as unknown as { cathode: C }).cathode.hud.subtitle(t), line)
      await expect(page.locator('.hud-sub.on')).toHaveCount(1)
      const r = await page.evaluate(() => {
        const b = document.querySelector('.hud-sub')!.getBoundingClientRect()
        const W = innerWidth
        const H = innerHeight
        return { b: { l: b.left, r: b.right, t: b.top, btm: b.bottom }, c: { l: W * 0.35, r: W * 0.65, t: H * 0.35, btm: H * 0.65 } }
      })
      const meets = !(r.b.r < r.c.l || r.b.l > r.c.r || r.b.btm < r.c.t || r.b.t > r.c.btm)
      expect(meets, `${size.width}x${size.height}: subtitle ${JSON.stringify(r.b)} vs centre ${JSON.stringify(r.c)}`).toBe(false)
    }
  })

  // Plan item 40: on a phone held sideways, Skill sat on "Drag to aim" and the inner column of buttons sat inside
  // the scope's circle. No two controls (or a control and the hint) overlap, and none reaches into the scope.
  test('touch controls at L: no overlaps, none inside the scope', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'touch layout only')
    test.setTimeout(400_000)
    await boot(page)
    await page.evaluate(() => {
      const c = (window as unknown as { cathode: C & { progress: { unlocks: { features: string[] } } } }).cathode
      c.progress.unlocks.features.push('crouch', 'takedown', 'focus', 'skills', 'swap')
      c.arsenal.owned.add('widowmaker')
      c.arsenal.equipId('widowmaker')
    })
    await page.waitForFunction(() => document.querySelectorAll('[data-btn]:not([hidden])').length >= 7, null, { timeout: 60_000 })
    const r = await page.evaluate(() => {
      type B = { n: string; l: number; r: number; t: number; b: number }
      const rect = (e: Element | null, n: string): B | null => {
        const q = e?.getBoundingClientRect()
        return q && q.width ? { n, l: q.left, r: q.right, t: q.top, b: q.bottom } : null
      }
      const items = [...document.querySelectorAll('[data-btn], .tbtn-menu')].map((e) => rect(e, (e as HTMLElement).dataset.btn ?? 'menu')).filter((x): x is B => !!x)
      const hint = rect(document.querySelector('.look-hint'), 'hint')
      const all = hint ? [...items, hint] : items
      const hit = (a: B, c: B) => !(a.r <= c.l || a.l >= c.r || a.b <= c.t || a.t >= c.b)
      const overlaps: string[] = []
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (hit(all[i]!, all[j]!)) overlaps.push(`${all[i]!.n}/${all[j]!.n}`)
      // The scope's circle: radius min(40vh, 40vw) about the centre (hud.css .hud-scope).
      const R = Math.min(innerWidth, innerHeight) * 0.4, cx = innerWidth / 2, cy = innerHeight / 2
      const inScope = items.filter((a) => Math.hypot(Math.max(a.l, Math.min(cx, a.r)) - cx, Math.max(a.t, Math.min(cy, a.b)) - cy) < R).map((a) => a.n)
      return { overlaps, inScope, n: items.length }
    })
    // Seven discs and the menu (plan item 44: Reload is a tap on the round count, Jump and Crouch are flicks).
    expect(r.n).toBeGreaterThanOrEqual(8)
    expect(r.overlaps).toEqual([])
    expect(r.inScope).toEqual([])
  })

  test('plan item 44: Jump and Crouch are flicks on the move side, with no disc', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'touch layout only')
    test.setTimeout(400_000)
    await boot(page)
    await page.evaluate(() => (window as unknown as { cathode: C & { progress: { unlocks: { features: string[] } } } }).cathode.progress.unlocks.features.push('crouch'))
    expect(await page.locator('[data-btn="jump"], [data-btn="crouch"]').count()).toBe(0)
    const tip = page.locator('.stick-tip')
    await expect(tip).toHaveText(/up: jump.*down: crouch/i, { timeout: 30_000 })
    await expect(tip).not.toHaveClass(/gone/)
    // A quick upward stroke of the move thumb: the session sees a jump, and the tip goes.
    const jumped = await page.evaluate(async () => {
      const area = document.querySelector('canvas')!.parentElement!
      const x = innerWidth * 0.15, y = innerHeight * 0.75
      const fire = (type: string, ty: number) => {
        const t = new Touch({ identifier: 7, target: area, clientX: x, clientY: ty })
        area.dispatchEvent(new TouchEvent(type, { changedTouches: [t], touches: type === 'touchend' ? [] : [t], bubbles: true, cancelable: true }))
      }
      const c = (window as unknown as { cathode: { input: { touchTapped: Set<string> } } }).cathode
      const seen: string[] = []
      const add = c.input.touchTapped.add.bind(c.input.touchTapped)
      c.input.touchTapped.add = (v: string) => (seen.push(v), add(v))
      fire('touchstart', y)
      fire('touchmove', y - 30)
      fire('touchmove', y - 70)
      fire('touchend', y - 70)
      return seen
    })
    expect(jumped).toContain('jump')
    await expect(tip).toHaveClass(/gone/)
  })

  // Owner (iPhone, 2026-11-08): the wordless rings left her guessing which one fires, so a used button keeps its word, quieter.
  test('plan item 44: a used button rests as a ring with its word quieter, and controls cover 18% or less at rest', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'touch layout only')
    test.setTimeout(400_000)
    await boot(page)
    await page.evaluate(() => (window as unknown as { cathode: C & { progress: { unlocks: { features: string[] } } } }).cathode.progress.unlocks.features.push('crouch', 'takedown', 'focus', 'skills', 'swap'))
    const aim = page.locator('[data-btn="aim"]')
    await expect(aim).toBeVisible({ timeout: 30_000 })
    await expect(aim).not.toHaveClass(/used/)
    // The arrival beat holds the controls back; wait until a thumb on Aim would land on it.
    await page.waitForFunction(() => {
      const r = document.querySelector('[data-btn="aim"]')!.getBoundingClientRect()
      return !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('[data-btn="aim"]')
    }, null, { timeout: 60_000 })
    // A real tap on Aim: the browser hit-tests the touch, so the button itself must take it (its layer lets
    // touches through to the play area). This failed before 2026-11-03: every disc inherited pointer-events none.
    const box = (await aim.boundingBox())!
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await expect(aim).toHaveClass(/used/, { timeout: 5_000 })
    // (20 s: the word fades by a CSS transition, which a loaded CI runner's SwiftShader page can hold back; it read 1 once)
    await expect.poll(() => aim.locator('.tbtn-label').evaluate((e) => Number(getComputedStyle(e).opacity)), { timeout: 20_000 }).toBeLessThan(0.9)
    expect(await aim.locator('.tbtn-label').evaluate((e) => Number(getComputedStyle(e).opacity))).toBeGreaterThan(0.5)
    expect(await page.evaluate(() => localStorage.getItem('cathode:touch-used:v1'))).toContain('aim')
    // At rest (no moment's button up), the controls' boxes cover 18% of the screen or less.
    const cover = await page.evaluate(() => {
      let a = 0
      for (const e of document.querySelectorAll<HTMLElement>('.tbtn:not(.idle):not([hidden]), .tbtn-menu, .stick')) {
        const r = e.getBoundingClientRect()
        a += r.width * r.height
      }
      return a / (innerWidth * innerHeight)
    })
    expect(cover).toBeLessThanOrEqual(0.18)
  })

  test('plan item 44: Takedown shows only beside an unaware guard', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'touch layout only')
    test.setTimeout(400_000)
    await boot(page)
    type P3 = V3 & { set(x: number, y: number, z: number): void; distanceTo(o: V3): number }
    type E = { alive: boolean; position: P3; motion: { yaw: number } }
    type W = { cathode: C & { progress: { unlocks: { features: string[] } }; enemies: E[]; job: { skipTo(n: number): void }; player: { pos: P3; yaw: number; pitch: number } } }
    await page.evaluate(() => (window as unknown as W).cathode.progress.unlocks.features.push('takedown'))
    const td = page.locator('[data-btn="takedown"]')
    await expect(td).not.toHaveAttribute('hidden', '', { timeout: 30_000 })
    // At the start no guard is within reach: the button is gone, and can't be hit.
    await expect(td).toHaveClass(/idle/, { timeout: 30_000 })
    expect(await td.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none')
    // Behind the first guard (the one under the lamp), 1.3 m off his back and looking at him: it comes up.
    await page.evaluate(() => {
      const c = (window as unknown as W).cathode
      c.job.skipTo(1)
      const g = c.enemies.filter((e) => e.alive).sort((a, b) => a.position.distanceTo(c.player.pos) - b.position.distanceTo(c.player.pos))[0]!
      const yaw = g.motion.yaw
      c.player.pos.set(g.position.x - Math.sin(yaw) * 1.3, g.position.y, g.position.z - Math.cos(yaw) * 1.3)
      c.player.yaw = Math.atan2(-Math.sin(yaw), -Math.cos(yaw))
      c.player.pitch = -0.15
    })
    await expect(td).not.toHaveClass(/idle/, { timeout: 60_000 })
    // Walked away (back to the start of the street): gone again.
    await page.evaluate(() => {
      const c = (window as unknown as W).cathode
      c.player.pos.set(c.player.pos.x + 12, c.player.pos.y, c.player.pos.z + 12)
    })
    await expect(td).toHaveClass(/idle/, { timeout: 60_000 })
  })

  test('plan item 44: a tap on the round count reloads, and its word shows when the mag runs low', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'touch layout only')
    test.setTimeout(400_000)
    await boot(page)
    type G = { cathode: C & { arsenal: { mag?: number; ammo?: Record<string, number> } } }
    expect(await page.locator('[data-btn="reload"]').count()).toBe(0)
    await page.evaluate(() => {
      const c = (window as unknown as G).cathode
      c.arsenal.owned.add('kestrel')
      c.arsenal.equipId('kestrel')
    })
    await page.waitForFunction(() => (window as unknown as G).cathode.arsenal.weapon.id === 'kestrel' && !(window as unknown as G).cathode.arsenal.busy, null, { timeout: 200_000 })
    const mag = page.locator('.hud-mag')
    await expect(mag).toHaveText(/^\d+$/, { timeout: 30_000 })
    const full = Number(await mag.textContent())
    // Fire until the mag is below a quarter: the word comes up under the count.
    // One forced frame is one pull; a pull inside the gun's cycle does nothing, so keep pulling.
    await page.waitForFunction(() => {
      if (document.querySelector('.hud-ammo.low, .hud-ammo.empty')) return true
      ;(window as unknown as G).cathode.input.forced = { fire: true }
      return false
    }, null, { timeout: 200_000, polling: 400 })
    await expect(page.locator('.hud-ammo-tap')).toBeVisible()
    const before = Number(await mag.textContent())
    expect(before).toBeLessThan(full)
    // A tap on the count is the reload.
    await page.locator('.hud-ammo').tap()
    await expect.poll(async () => Number(await mag.textContent()), { timeout: 60_000 }).toBe(full)
    await expect(page.locator('.hud-ammo-tap')).toBeHidden()
  })

  test('plan item 737: at L the HUD covers 12% or less, the objective folds, and the move lesson goes after a move', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'the phone held sideways')
    test.setTimeout(400_000)
    await boot(page)
    await expect(page.locator('.hud-teach.on')).toBeVisible({ timeout: 60_000 })
    // The case note folds away 3 s after it is set (plan item 869: no diamond left behind).
    await expect(page.locator('.hud-objective.folded')).toHaveCount(1, { timeout: 60_000 })
    // Plan item 922 (was 869's empty fold): folded, the note keeps the goal on screen as one line in the file's voice
    // (no eyebrow), no wider than 40% of the view, so the case is never out of sight in play.
    await expect.poll(() => page.evaluate(() => {
      const o = document.querySelector('.hud-objective')!, r = o.getBoundingClientRect()
      const t = o.querySelector('.hud-objective-text')!.getBoundingClientRect()
      return Number(getComputedStyle(o).opacity) > 0.9 && t.height > 8 && t.height < 30 && r.width <= innerWidth * 0.42 && (o.textContent ?? '').length > 0
    }), { timeout: 5_000 }).toBe(true)
    const share = await page.evaluate(() => {
      const W = innerWidth, H = innerHeight
      const boxes: DOMRect[] = []
      for (const s of ['.hud-objective', '.hud-vitals', '.hud-cath', '.hud-teach', '.hud-compass', '.hud-tr', '.hud-sub', '.hud-feed', '.look-hint'])
        for (const e of document.querySelectorAll(s)) {
          const cs = getComputedStyle(e)
          if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) continue
          const r = e.getBoundingClientRect()
          if (r.width >= 1 && r.height >= 1) boxes.push(r)
        }
      let hit = 0, n = 0
      for (let y = 1; y < H; y += 3)
        for (let x = 1; x < W; x += 3, n++) if (boxes.some((b) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom)) hit++
      return hit / n
    })
    expect(share).toBeLessThanOrEqual(0.12)
    // The slip sits bottom centre, clear of the left column (the vitals) and below the crosshair.
    const slip = (await page.locator('.hud-teach').boundingBox())!
    expect(slip.x).toBeGreaterThan(160)
    expect(slip.y).toBeGreaterThan(390 / 2)
    // Plan item 758: and below the central 30% x 30% of the view, where the fight is framed (its top at 0.65 H or lower)
    expect(slip.y).toBeGreaterThanOrEqual(390 * 0.65)
    // Plan item 823: once read it folds away, leaving the lower street clear in play (the lesson itself stays set).
    await expect(page.locator('.hud-teach.on.folded')).toHaveCount(1, { timeout: 60_000 })
    await expect.poll(() => page.locator('.hud-teach').evaluate((e) => Number(getComputedStyle(e).opacity)), { timeout: 10_000 }).toBeLessThan(0.05)
    // She walks a couple of metres: the lesson goes.
    await page.evaluate(() => { (window as unknown as { cathode: C }).cathode.player.pos.z -= 2 })
    await expect(page.locator('.hud-teach.on')).toHaveCount(0, { timeout: 60_000 })
  })

  test('plan item 922: Cath\'s chip says a bark beside the vitals, the case shows from spawn, and no HUD box meets a control', async ({ page, hasTouch }) => {
    test.setTimeout(400_000)
    await boot(page, hasTouch ? { width: 844, height: 390 } : { width: 1440, height: 900 })
    // The objective is up within a second of the first frame, at 13 px or more.
    const obj = page.locator('.hud-objective-text')
    await expect(obj).not.toHaveText('', { timeout: 1_000 })
    expect(parseFloat(await obj.evaluate((e) => getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(13)
    // Her face is on the HUD at rest, quiet.
    const chip = page.locator('.hud-cath')
    // Plan item 957: the 3D sculpt's baked face (an image, loaded), not the shared 2D cartoon; 48 px+ on a landscape
    // phone, 64 at D.
    const face = chip.locator('.hud-cath-pic img.hud-cath-face')
    await expect(face).toHaveCount(1)
    await expect(chip.locator('.hud-cath-pic svg')).toHaveCount(0)
    await expect.poll(() => face.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth), { timeout: 30_000 }).toBe(256)
    expect((await chip.locator('.hud-cath-pic').boundingBox())!.width).toBeGreaterThanOrEqual(hasTouch ? 48 : 64)
    await expect(chip).not.toHaveClass(/is-speaking/)
    // A bark: the ring lights, her face changes, the line reads beside her, then it goes.
    // Read in the same task as the call: under SwiftShader a frame can block the main thread past the bark's 2 s,
    // so separate polls could land after it has already gone.
    const spoken = await page.evaluate(() => {
      ;(window as unknown as { cathode: C }).cathode.hud.cathSpeak('Stay down.', 'smirk', 2000)
      const c = document.querySelector<HTMLElement>('.hud-cath')!
      return { line: c.classList.contains('has-line'), face: c.dataset.face, text: c.querySelector('.hud-cath-line')?.textContent, img: c.querySelector<HTMLImageElement>('.hud-cath-face')?.dataset.face }
    })
    // (the face swaps in the same task as the bark: the images were fetched with the HUD)
    expect(spoken).toEqual({ line: true, face: 'smirk', text: 'Stay down.', img: 'smirk' })
    await expect(chip).not.toHaveClass(/is-speaking/, { timeout: 10_000 })
    await expect(chip).toHaveAttribute('data-face', 'determined')
    // Plan item 957 slice 4: a hit's bark wears her wince (baked, loaded), swapped in the same task.
    const hurt = await page.evaluate(() => {
      ;(window as unknown as { cathode: C }).cathode.hud.cathSpeak('That stung.', 'wince', 2000)
      const i = document.querySelector<HTMLImageElement>('.hud-cath .hud-cath-face')!
      return { face: i.dataset.face, loaded: i.complete && i.naturalWidth }
    })
    expect(hurt).toEqual({ face: 'wince', loaded: 256 })
    await expect(chip).not.toHaveClass(/is-speaking/, { timeout: 10_000 })
    // The weapon card: the Pin says what it is in the rounds' place; a gun shows its rounds (and on a desktop its art).
    await expect(page.locator('.hud-melee')).toBeVisible()
    await page.evaluate(() => {
      const c = (window as unknown as { cathode: C }).cathode
      c.arsenal.owned.add('kestrel')
      c.arsenal.equipId('kestrel')
    })
    await expect(page.locator('.hud-mag')).toBeVisible({ timeout: 60_000 })
    await expect(page.locator('.hud-melee')).toBeHidden()
    if (!hasTouch) await expect(page.locator('.hud-weapon-art svg.wa-pistol')).toBeVisible()
    // With the bark up, no HUD box meets the stick or a button.
    await page.evaluate(() => (window as unknown as { cathode: C }).cathode.hud.cathSpeak('Now we\u2019re talking.', 'delighted', 60_000))
    await expect(chip).toHaveClass(/has-line/)
    const meets = await page.evaluate(() => {
      const box = (e: Element) => e.getBoundingClientRect()
      const hit = (a: DOMRect, b: DOMRect) => a.width > 0 && b.width > 0 && !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom)
      const hud = ['.hud-objective', '.hud-vitals', '.hud-cath', '.hud-arms'].flatMap((q) => [...document.querySelectorAll(q)].map((e) => [q, box(e)] as const))
      const ctl = [...document.querySelectorAll<HTMLElement>('[data-btn], .stick')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => [e.dataset.btn ?? 'stick', box(e)] as const)
      return hud.flatMap(([q, a]) => ctl.filter(([, b]) => hit(a, b)).map(([n]) => `${q}/${n}`))
    })
    expect(meets).toEqual([])
  })
})

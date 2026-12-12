import { expect, test } from '@playwright/test'

// Plan item 806: the field's labels are one layer with a hierarchy, threat (convoy badges, column chips, depot signs,
// the gate's plates) > Cath's line > reward ('+N'). Mid-round on l27 and l34 (2D, twelve towers, four rounds sent), a
// reward number or text float never meets a threat label, Cath's line or another reward; at most three '+N' stand at
// once; and the column chips count vehicles as '×N' (a '+N' read as a reward).
// Plan item 884: the field's '+N' numbers stand only under reduced motion (otherwise gains fly to the purse as coins),
// so this layout check runs there.
test.use({ reducedMotion: 'reduce' })

type R = { x: number; y: number; w: number; h: number }
type HG = {
  game(): { level: { path: number[][]; path2?: number[][]; rows: number; cols: number; towers: string[] } }
  place(g: unknown, kind: string, c: number, r: number): { ok: boolean }
  arm?(g: unknown): void
  sendWave(g: unknown, forced?: boolean): void
  renderer(): { gainRects(): Array<R & { fading: boolean }>; floatRects(): R[]; shownQueue?: { plates: R[] } | null }
  field2d(): { badges: R[]; chips: R[]; vehicles: R[]; depots: R[]; towers: R[]; rings: Array<{ x: number; y: number }> } | null
}

for (const level of [27, 34]) {
  test(`level ${level} mid-round: rewards never meet a threat label, Cath's line or each other`, async ({ page }) => {
    test.setTimeout(180_000)
    const stars = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [String(i + 1), 3]))
    const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
    await page.goto('/hedgerow/?sandbox=1&2d')
    await page.evaluate(([s, t, l]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [l as number]: true }, seen: {}, tips: t })), [stars, tips, level] as const)
    await page.goto(`/hedgerow/?sandbox=1&2d&level=${level}`)
    await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 90_000 })
    await page.addStyleTag({ content: '#intro { display: none !important; }' })
    await page.evaluate(() => {
      const h = (window as unknown as { hedgerow: HG }).hedgerow
      const g = h.game()
      const path = [...g.level.path, ...(g.level.path2 ?? [])]
      const near = (c: number, r: number) => Math.min(...path.map(([pc, pr]) => Math.abs(pc! - c) + Math.abs(pr! - r)))
      const spots: number[][] = []
      for (let r = 0; r < g.level.rows; r++) for (let c = 0; c < g.level.cols; c++) spots.push([near(c, r), c, r])
      spots.sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!)
      let n = 0
      for (const [, c, r] of spots) {
        if (n >= 12) break
        if (h.place(g, g.level.towers[n % g.level.towers.length]!, c!, r!).ok) n++
      }
      h.arm?.(g)
      for (let i = 0; i < 4; i++) h.sendWave(g, true)
    })
    const meet = (a: R, b: R) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
    let rewards = 0
    let chips = 0
    let chipOnTower = 0
    let chipOnCar = 0
    for (let i = 0; i < 24; i++) {
      await page.waitForTimeout(400)
      const f = await page.evaluate(() => {
        const h = (window as unknown as { hedgerow: HG }).hedgerow
        const r = h.renderer()
        const d = h.field2d()!
        const c = document.getElementById('canvas')!.getBoundingClientRect()
        const bark = document.querySelector('#cath-bark:not([hidden]):not(.leaving)')?.getBoundingClientRect()
        return {
          gains: r.gainRects(),
          floats: r.floatRects(),
          threats: [...d.badges, ...d.chips, ...d.depots, ...(r.shownQueue?.plates ?? [])],
          chips: d.chips.length,
          chipBoxes: d.chips,
          vehicles: d.vehicles,
          towers: d.towers,
          ringCells: d.rings.map((q) => `${Math.floor(q.x)},${Math.floor(q.y)}`),
          say: bark && bark.width ? [{ x: bark.left - c.left, y: bark.top - c.top, w: bark.width, h: bark.height }] : [],
        }
      })
      const reward = [...f.gains, ...f.floats]
      rewards += f.gains.length
      // Plan item 822: a column's '×N' keeps off the towers (l34's '×41' stood on the Beehive by the lane)
      // Plan item 822: one shock ring a cell (a volley at a merge stacked 11-17 into one white knot); three allowed: a
      // ring of another colour, or one 0.7 cells off across a cell's edge, stands beside the merged one
      const perCell = new Map<string, number>()
      for (const k of f.ringCells) perCell.set(k, (perCell.get(k) ?? 0) + 1)
      expect(Math.max(0, ...perCell.values()), 'rings in one cell').toBeLessThanOrEqual(3)
      if (f.chipBoxes.some((q) => f.towers.some((t) => meet(q, t)))) chipOnTower++
      // Plan item 888: nor on a vehicle by more than 2 px (plan1206b P l34's 'x72' over a lorry's cab)
      if (f.chipBoxes.some((q) => f.vehicles.some((v) => meet({ x: q.x + 2, y: q.y + 2, w: q.w - 4, h: q.h - 4 }, v)))) chipOnCar++
      chips += f.chips
      // (plan item 989: or a column counted on its depot's board, just out of its gate or behind it)
      chips += await page.evaluate(() => ((window as unknown as { hedgerow: { convoy?: () => { cols: Array<{ boarded: boolean }> } | null } }).hedgerow.convoy?.()?.cols ?? []).filter((c) => c.boarded).length)
      expect(f.gains.filter((g) => !g.fading).length, 'at most three numbers standing').toBeLessThanOrEqual(3)
      for (const [k, a] of reward.entries()) {
        for (const b of reward.slice(k + 1)) expect(meet(a, b), `reward ${JSON.stringify(a)} meets reward ${JSON.stringify(b)}`).toBe(false)
        for (const t of f.threats) expect(meet(a, t), `reward ${JSON.stringify(a)} on threat ${JSON.stringify(t)}`).toBe(false)
        for (const s of f.say) expect(meet(a, s), `reward ${JSON.stringify(a)} under Cath's line`).toBe(false)
      }
    }
    expect(rewards, 'the field pays').toBeGreaterThan(4)
    expect(chips, 'a column waits').toBeGreaterThan(0)
    // (a frame with every spot round the column's head taken by towers keeps the chip where it was)
    expect(chipOnTower, "frames with a column's '×N' on a tower").toBeLessThanOrEqual(1)
    expect(chipOnCar, "frames with a column's '×N' on a vehicle").toBeLessThanOrEqual(1)
  })
}

// 3D at D: a bounty floater or a tower's pooled '+N' never stands on a convoy's badge or column chip (l34, the round
// going; plan1203 hedge-l27-3d: '+19' under the windmill lane's badge).
test('3D level 34 mid-round: rewards never stand on a convoy badge', async ({ page }, info) => {
  test.skip(info.project.name !== 'site-desktop', '3D at D only (headless WebGL is slow)')
  test.setTimeout(240_000)
  const stars = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [String(i + 1), 3]))
  const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
  await page.goto('/hedgerow/?sandbox=1')
  await page.evaluate(([s, t]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { 34: true }, seen: {}, tips: t })), [stars, tips] as const)
  await page.goto('/hedgerow/?sandbox=1&level=34')
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 120_000 })
  await page.addStyleTag({ content: '#intro { display: none !important; }' })
  await page.evaluate(() => {
    const h = (window as unknown as { hedgerow: HG }).hedgerow
    const g = h.game()
    const path = [...g.level.path, ...(g.level.path2 ?? [])]
    const near = (c: number, r: number) => Math.min(...path.map(([pc, pr]) => Math.abs(pc! - c) + Math.abs(pr! - r)))
    const spots: number[][] = []
    for (let r = 0; r < g.level.rows; r++) for (let c = 0; c < g.level.cols; c++) spots.push([near(c, r), c, r])
    spots.sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!)
    let n = 0
    for (const [, c, r] of spots) {
      if (n >= 12) break
      if (h.place(g, g.level.towers[n % g.level.towers.length]!, c!, r!).ok) n++
    }
    h.arm?.(g)
    for (let i = 0; i < 4; i++) h.sendWave(g, true)
  })
  const meet = (a: R, b: R) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
  let rewards = 0
  let badges = 0
  let onTower = 0
  for (let i = 0; i < 16; i++) {
    await page.waitForTimeout(1000)
    const f = await page.evaluate(() => {
      const c = (window as unknown as { hedgerow: { callouts(): { callouts: Array<R & { text: string }>; marks: R[]; towers: R[] } | null } }).hedgerow.callouts()
      const cv = document.getElementById('canvas')!.getBoundingClientRect()
      // (plan item 989: a lane whose depot shows its plate counts its road on the plate's van chip, its badges down)
      const threats = [...document.querySelectorAll<HTMLElement>('.swarm-badge:not([hidden]), .gate-plate:not([hidden]) > .gate-plate-out:not([hidden])')]
        .map((e) => e.getBoundingClientRect())
        .filter((r) => r.width)
        .map((r) => ({ x: r.left - cv.left, y: r.top - cv.top, w: r.width, h: r.height }))
      return { rewards: [...(c?.callouts ?? []).filter((x) => /^\+\d/.test(x.text)), ...(c?.marks ?? [])], threats, towers: c?.towers ?? [] }
    })
    rewards += f.rewards.length
    badges += f.threats.length
    // Plan item 822: a convoy's pill or a column's chip keeps off the towers (l34's pill stood on the windmill, the
    // lighthouse and the beehive in 7-19 frames of 20)
    if (f.threats.some((t) => f.towers.some((b) => meet(t, b)))) onTower++
    for (const a of f.rewards) for (const t of f.threats) expect(meet(a, t), `reward ${JSON.stringify(a)} on badge ${JSON.stringify(t)}`).toBe(false)
  }
  expect(rewards, 'the field pays').toBeGreaterThan(0)
  expect(badges, 'convoys on the road').toBeGreaterThan(0)
  // (a frame where every spot round a pill is taken keeps it where it was)
  expect(onTower, 'frames with a badge on a tower').toBeLessThanOrEqual(2)
})

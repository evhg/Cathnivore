import { expect, test } from '@playwright/test'

// Plan item 871: convoys that stay readable in traffic. In the 2D field's busy rounds (l34 round 18, l27 round 15,
// eight towers by the lane), sampled through the round: no two vehicles overlap by more than 20% of the smaller body,
// no count badge or column chip covers a vehicle's middle, no depot's TO GO board meets a vehicle, and the count tag
// stays under 160 px wide. (The 3D measure is the probe scripts/hedgerow-871-overlap.mjs; its projected boxes still
// read 20-36% at D l27 where the lane runs toward the lens.)
type Box = { x: number; y: number; w: number; h: number }
type HG = {
  game(): { level: { rows: number; cols: number; towers: string[]; path: number[][]; path2?: number[][] }; wave: number }
  place(g: unknown, kind: string, c: number, r: number): { ok: boolean }
  sendWave(g: unknown, force?: boolean): void
  arm?(g: unknown): void
  field2d(): { vehicles: Box[]; badges: Box[]; chips: Box[] } | null
  labels(): Array<Box & { kind: string }>
}
const meet = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

for (const [level, round] of [[34, 18], [27, 15]] as const)
  test(`level ${level} round ${round}: the convoy reads in traffic`, async ({ page }) => {
    test.setTimeout(180_000)
    const stars = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [String(i + 1), 3]))
    const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
    await page.goto('/hedgerow/?sandbox=1&2d')
    await page.evaluate(([s, t, lv]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [lv as number]: true }, tips: t })), [stars, tips, level] as const)
    await page.goto(`/hedgerow/?sandbox=1&2d&level=${level}`)
    await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 60_000 })
    await page.addStyleTag({ content: '#intro { display: none !important; }' })
    await page.evaluate((r) => {
      const h = (window as unknown as { hedgerow: HG }).hedgerow
      const g = h.game()
      const path = [...g.level.path, ...(g.level.path2 ?? [])]
      const near = (c: number, rr: number) => Math.min(...path.map(([pc, pr]) => Math.abs(pc! - c) + Math.abs(pr! - rr)))
      const cover = (c: number, rr: number) => path.filter(([pc, pr]) => Math.hypot(pc! - c, pr! - rr) <= 2.2).length
      const spots: Array<[number, number, number]> = []
      for (let rr = 0; rr < g.level.rows; rr++) for (let c = 0; c < g.level.cols; c++) spots.push([near(c, rr), c, rr])
      spots.sort((a, b) => Number(a[0] > 1) - Number(b[0] > 1) || cover(b[1], b[2]) - cover(a[1], a[2]) || a[0] - b[0])
      let n = 0
      for (const [, c, rr] of spots) {
        if (n >= 8) break
        try {
          if (h.place(g, g.level.towers[n % g.level.towers.length]!, c, rr).ok) n++
        } catch {
          /* a cell that takes no tower */
        }
      }
      h.arm?.(g)
      g.wave = r - 1
      h.sendWave(g, true)
    }, round)
    const bad: string[] = []
    let seen = 0
    let widest = 0
    for (let i = 0; i < 14; i++) {
      await page.waitForTimeout(600)
      await page.evaluate(() => document.querySelector<HTMLElement>('.intro:not([hidden]) .intro-go')?.click())
      const f = await page.evaluate(() => {
        const h = (window as unknown as { hedgerow: HG }).hedgerow
        const c = document.getElementById('canvas')!.getBoundingClientRect()
        const sh = (bs: Box[] | undefined) => (bs ?? []).map((v) => ({ x: v.x + c.left, y: v.y + c.top, w: v.w, h: v.h }))
        const f = h.field2d()
        const labels = h.labels()
        return { veh: sh(f?.vehicles), tags: [...sh(f?.badges), ...sh(f?.chips)], boards: labels.filter((l) => l.kind === 'board'), badges: labels.filter((l) => l.kind === 'badge') }
      })
      seen = Math.max(seen, f.veh.length)
      for (let a = 0; a < f.veh.length; a++)
        for (let b = a + 1; b < f.veh.length; b++) {
          const A = f.veh[a]!, B = f.veh[b]!
          if (meet(A, B) > 0.2 * Math.min(A.w * A.h, B.w * B.h)) bad.push(`t${i} vehicles ${JSON.stringify(A)} and ${JSON.stringify(B)}`)
        }
      for (const t of f.tags)
        for (const v of f.veh) {
          const cx = v.x + v.w / 2, cy = v.y + v.h / 2
          if (cx > t.x && cx < t.x + t.w && cy > t.y && cy < t.y + t.h) bad.push(`t${i} tag ${JSON.stringify(t)} on a vehicle`)
        }
      for (const bd of f.boards) for (const v of f.veh) if (meet(bd, v) > 2) bad.push(`t${i} board ${JSON.stringify(bd)} on ${JSON.stringify(v)}`)
      for (const bd of f.badges) widest = Math.max(widest, bd.w)
    }
    expect(seen, 'a convoy on the lane').toBeGreaterThanOrEqual(8)
    expect(widest, 'the count tag').toBeLessThan(160)
    expect(bad.slice(0, 8)).toEqual([])
  })

import { expect, test } from '@playwright/test'

// Plan item 871: convoys that stay readable in traffic. In the 2D field's busy rounds (l34 round 18, l27 round 15,
// eight towers by the lane), sampled through the round: no two vehicles overlap by more than 20% of the smaller body,
// no count badge or column chip covers a vehicle's middle, no depot's TO GO board meets a vehicle, and the count tag
// stays under 160 px wide. In 3D the vehicles' overlap is measured by silhouette (the convex hull of each instance's
// projected vertices): a projected box on a lane running toward the lens is mostly empty corners.
type Box = { x: number; y: number; w: number; h: number }
type HG = {
  game(): { level: { rows: number; cols: number; towers: string[]; path: number[][]; path2?: number[][] }; wave: number }
  place(g: unknown, kind: string, c: number, r: number): { ok: boolean }
  sendWave(g: unknown, force?: boolean): void
  arm?(g: unknown): void
  field2d(): { vehicles: Box[]; badges: Box[]; chips: Box[] } | null
  labels(): Array<Box & { kind: string }>
  renderer(): { rungHulls(): Array<{ pts: Array<[number, number]> }> }
}
type Pt = [number, number]
const signed = (q: Pt[]) => q.reduce((s, [x0, y0], i) => s + x0 * q[(i + 1) % q.length]![1] - q[(i + 1) % q.length]![0] * y0, 0)
const area = (q: Pt[]) => Math.abs(signed(q)) / 2
/** Sutherland-Hodgman: the part of convex polygon a inside convex polygon b. */
const clip = (a: Pt[], b: Pt[]): Pt[] => {
  if (a.length < 3 || b.length < 3) return []
  const k = Math.sign(signed(b))
  let out = a
  for (let i = 0; i < b.length && out.length; i++) {
    const [ex, ey] = b[i]!, [fx, fy] = b[(i + 1) % b.length]!
    const side = ([x, y]: Pt) => k * ((fx - ex) * (y - ey) - (fy - ey) * (x - ex))
    const inp = out
    out = []
    for (let j = 0; j < inp.length; j++) {
      const P = inp[j]!, Q = inp[(j + 1) % inp.length]!, sp = side(P), sq = side(Q)
      if (sp >= 0) out.push(P)
      if (sp >= 0 !== sq >= 0) out.push([P[0] + (sp / (sp - sq)) * (Q[0] - P[0]), P[1] + (sp / (sp - sq)) * (Q[1] - P[1])])
    }
  }
  return out
}
const meet = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

for (const mode of ['2d', '3d'] as const)
for (const [level, round] of [[34, 18], [27, 15]] as const)
  test(`${mode} level ${level} round ${round}: the convoy reads in traffic`, async ({ page }) => {
    test.setTimeout(mode === '3d' ? 300_000 : 180_000)
    const q = mode === '2d' ? '&2d' : ''
    const stars = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [String(i + 1), 3]))
    const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
    if (process.env.THROTTLE) { const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.THROTTLE) }) }
    await page.goto(`/hedgerow/?sandbox=1${q}`)
    await page.evaluate(([s, t, lv]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { [lv as number]: true }, tips: t })), [stars, tips, level] as const)
    await page.goto(`/hedgerow/?sandbox=1${q}&level=${level}`)
    await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 90_000 })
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
    // At least the set samples, then on until the convoy has formed: a slow runner draws fewer frames a second, so
    // the round's vehicles are still leaving the depot when the set samples end (CI read 4 at l27 in 20 s).
    const need = mode === '3d' ? 6 : 8
    for (let i = 0; i < (mode === '3d' ? 24 : 30) && (i < (mode === '3d' ? 10 : 14) || seen < need); i++) {
      await page.waitForTimeout(mode === '3d' ? 2000 : 600)
      await page.evaluate(() => document.querySelector<HTMLElement>('.intro:not([hidden]) .intro-go')?.click())
      const f = await page.evaluate((mode) => {
        const h = (window as unknown as { hedgerow: HG }).hedgerow
        const c = document.getElementById('canvas')!.getBoundingClientRect()
        const sh = (bs: Box[] | undefined) => (bs ?? []).map((v) => ({ x: v.x + c.left, y: v.y + c.top, w: v.w, h: v.h }))
        const labels = h.labels()
        const boards = labels.filter((l) => l.kind === 'board')
        const badges = labels.filter((l) => l.kind === 'badge')
        if (mode === '3d') {
          const hulls = h.renderer().rungHulls().map((u) => u.pts.map(([x, y]) => [x + c.left, y + c.top] as [number, number]))
          const veh = hulls.map((p) => {
            const xs = p.map((q) => q[0]), ys = p.map((q) => q[1])
            return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }
          })
          return { veh, hulls, tags: badges as Box[], boards, badges }
        }
        const f = h.field2d()
        return { veh: sh(f?.vehicles), hulls: null, tags: [...sh(f?.badges), ...sh(f?.chips)], boards, badges }
      }, mode)
      seen = Math.max(seen, f.veh.length)
      for (let a = 0; a < f.veh.length; a++)
        for (let b = a + 1; b < f.veh.length; b++) {
          const A = f.veh[a]!, B = f.veh[b]!
          const over = f.hulls ? area(clip(f.hulls[a]!, f.hulls[b]!)) / Math.min(area(f.hulls[a]!), area(f.hulls[b]!)) : meet(A, B) / Math.min(A.w * A.h, B.w * B.h)
          if (over > 0.2) bad.push(`t${i} vehicles ${JSON.stringify(A)} and ${JSON.stringify(B)} (${Math.round(over * 100)}%)`)
        }
      for (const t of f.tags)
        for (const v of f.veh) {
          const cx = v.x + v.w / 2, cy = v.y + v.h / 2
          if (cx > t.x && cx < t.x + t.w && cy > t.y && cy < t.y + t.h) bad.push(`t${i} tag ${JSON.stringify(t)} on a vehicle`)
        }
      for (const bd of f.boards) for (const v of f.veh) if (meet(bd, v) > 2) bad.push(`t${i} board ${JSON.stringify(bd)} on ${JSON.stringify(v)}`)
      for (const bd of f.badges) widest = Math.max(widest, bd.w)
    }
    // (3D draws fewer: a vehicle whose slot can't hold its roof's overhang waits in its column, counted on its plate)
    expect(seen, 'a convoy on the lane').toBeGreaterThanOrEqual(need)
    expect(widest, 'the count tag').toBeLessThan(160)
    expect(bad.slice(0, 8)).toEqual([])
  })

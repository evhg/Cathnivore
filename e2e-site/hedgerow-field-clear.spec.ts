import { expect, test } from '@playwright/test'

// Plan item 825: on a phone the field is kept clear of readouts. At 390x844 on l27 and l34 (2D, sandbox, twelve towers,
// rounds 11-13), Cath's line, the convoy bars, the column chips, the gate's count plates and the lead's name tag each
// cover no tower box and no road tile by more than 10% of their own area, and none overlaps another.
type R = { x: number; y: number; w: number; h: number }
type HG = {
  game(): { wave: number; phase: string; level: { path: number[][]; path2?: number[][]; rows: number; cols: number; towers: string[] } }
  place(g: unknown, kind: string, c: number, r: number): { ok: boolean }
  arm?(g: unknown): void
  sendWave(g: unknown, forced?: boolean): void
  gateQueue(): { plates: R[]; names: R[] } | null
  field2d(): { badges: R[]; chips: R[]; towers: R[]; roads: R[] } | null
}

const PROBE = !!process.env.PROBE_825

for (const level of [27, 34]) {
  test(`phone level ${level}: readouts keep off towers, the road and each other`, async ({ page }, info) => {
    test.skip(info.project.name !== 'site-phone', 'phone only')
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
      g.wave = 10
    })
    const sample = () =>
      page.evaluate(() => {
        const h = (window as unknown as { hedgerow: HG }).hedgerow
        const d = h.field2d()!
        const q = h.gateQueue()
        const c = document.getElementById('canvas')!.getBoundingClientRect()
        const bark = document.querySelector('#cath-bark:not([hidden]):not(.leaving)')?.getBoundingClientRect()
        const say = bark && bark.width && getComputedStyle(document.getElementById('cath-bark')!).visibility !== 'hidden' ? [{ x: bark.left - c.left, y: bark.top - c.top, w: bark.width, h: bark.height }] : []
        return {
          wave: h.game().wave,
          readouts: [
            ...say.map((r) => ({ ...r, k: 'bark' })),
            ...d.badges.map((r) => ({ ...r, k: 'bar' })),
            ...d.chips.map((r) => ({ ...r, k: 'chip' })),
            ...(q?.plates ?? []).map((r) => ({ ...r, k: 'plate' })),
            ...(q?.names ?? []).map((r) => ({ ...r, k: 'name' })),
          ],
          towers: d.towers,
          roads: d.roads,
        }
      })
    const inter = (a: R, b: R) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
    const cover = (a: R, bs: R[]) => bs.reduce((s, b) => s + inter(a, b), 0) / Math.max(1, a.w * a.h)
    const kinds = new Set<string>()
    const bad: string[] = []
    const check = (f: Awaited<ReturnType<typeof sample>>, when: string) => {
      for (const [i, a] of f.readouts.entries()) {
        kinds.add(a.k)
        const onTower = cover(a, f.towers)
        const onRoad = cover(a, f.roads)
        if (PROBE) console.log(when, f.wave, a.k, Math.round(a.x), Math.round(a.y), Math.round(a.w), Math.round(a.h), 'tower', onTower.toFixed(2), 'road', onRoad.toFixed(2))
        if (onTower > 0.1) bad.push(`${when} ${a.k} ${onTower.toFixed(2)} on towers`)
        if (onRoad > 0.1) bad.push(`${when} ${a.k} ${onRoad.toFixed(2)} on road`)
        for (const b of f.readouts.slice(i + 1)) if (inter(a, b) > 0) bad.push(`${when} ${a.k} meets ${b.k}`)
      }
    }
    // Between rounds: the gate's queue (its name tag and plates) waits
    for (let i = 0; i < 4; i++) {
      await page.waitForTimeout(400)
      check(await sample(), 'build')
    }
    if (PROBE) await page.screenshot({ path: `${process.env.PROBE_825}/l${level}-build.png` })
    // and mid-round, rounds 11-13
    await page.evaluate(() => {
      const h = (window as unknown as { hedgerow: HG }).hedgerow
      for (let i = 0; i < 3; i++) h.sendWave(h.game(), true)
    })
    let boarded = 0
    for (let i = 0; i < 20; i++) {
      await page.waitForTimeout(400)
      check(await sample(), 'round')
      // (plan item 989: a column waiting at its depot's gate is counted on the depot's board, not by a badge)
      // (and a lane with a depot counts its vehicles on the road there too, a van and a number beside 'to go')
      boarded += await page.locator('.depot-road:not([hidden])').count()
      boarded += await page.evaluate(() => ((window as unknown as { hedgerow: { convoy?: () => { cols: Array<{ boarded: boolean }> } | null } }).hedgerow.convoy?.()?.cols ?? []).filter((c) => c.boarded).length)
      if (PROBE && i % 7 === 3) await page.screenshot({ path: `${process.env.PROBE_825}/l${level}-round${i}.png` })
    }
    if (PROBE) console.log('kinds', [...kinds].join(','), '\n' + bad.join('\n'))
    expect(kinds.has('name'), 'the lead carries its name between rounds').toBe(true)
    expect(kinds.has('bar') || boarded > 0, 'a convoy bar (or a column on its depot board) mid-round').toBe(true)
    expect(bad, 'readouts on towers, the road or each other').toEqual([])
  })
}
